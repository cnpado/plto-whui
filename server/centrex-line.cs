using System;
using System.IO;
using System.Text;
using System.Windows.Forms;
using System.Runtime.InteropServices;
using System.Security.Cryptography;
using System.Text.RegularExpressions;
using System.Threading;

// 회선마다 별도 32비트 프로세스. 표준 출력에는 허용된 상태 코드와 수신 번호만 쓴다.
sealed class CentrexLine : AxHost {
    CentrexLine() : base("86019f2f-2899-4c4c-a6fe-24cff7cd6d4c") {}
    delegate void Event(ref string data);
    static readonly Guid EventsId = new Guid("97b495af-ff42-46bf-9c8a-16d97650701d");
    static readonly byte[] Purpose = Encoding.UTF8.GetBytes("PLTO/Centrex/v1");
    static string Field(string data,string key) {
        return Regex.Match(data ?? "",@"(?i)(?:^|\|)\s*"+key+@"\s*[:=]([^|]*)").Groups[1].Value.Trim();
    }
    static void Send(string value) { Console.WriteLine(value); Console.Out.Flush(); }
    static byte[] Unseal(string data) {
        return ProtectedData.Unprotect(Convert.FromBase64String(data),Purpose,DataProtectionScope.CurrentUser);
    }
    [STAThread] static int Main(string[] args) {
        try {
            if(args.Length!=1) return 2;
            if(args[0]=="seal") {
                byte[] plain=Convert.FromBase64String(Console.ReadLine());
                try {
                    Send(Convert.ToBase64String(ProtectedData.Protect(plain,Purpose,DataProtectionScope.CurrentUser)));
                } finally {Array.Clear(plain,0,plain.Length);}
                return 0;
            }
            bool test=args[0]=="check";
            if(!test && args[0]!="run" && args[0]!="verify") return 2;
            string[] credentials=null;
            if(!test) {
                try {
                    byte[] plain=Unseal(Console.ReadLine());
                    try {credentials=Encoding.UTF8.GetString(plain).Split('\0');}
                    finally {Array.Clear(plain,0,plain.Length);}
                    if(credentials.Length!=2) throw new FormatException();
                    if(args[0]=="verify") {Send("verified");return 0;}
                } catch {Send("locked");return 3;}
            }
            using(var hash=SHA256.Create())
            using(var file=File.OpenRead(Path.Combine(AppDomain.CurrentDomain.BaseDirectory,"LGUBaseOpenApi.ocx"))) {
                if(BitConverter.ToString(hash.ComputeHash(file)).Replace("-","")!="91067999BB25A33BF499D6189DB47B2A193FE97029997AC1F3C6C9D27CDAD1C8") return 4;
            }
            using(var form=new Form())
            using(var ax=new CentrexLine())
            using(var tick=new System.Windows.Forms.Timer {Interval=5000}) {
                form.Controls.Add(ax);
                var handle=form.Handle;
                ax.CreateControl();
                handle=ax.Handle;
                object api=ax.GetOcx();
                bool ready=false, stopping=false;
                Action<string> stop=reason=>{
                    if(stopping) return;
                    stopping=true;
                    Send(reason);
                    Application.ExitThread();
                };
                Event login=delegate(ref string data) {
                    int status;
                    if(!int.TryParse(Field(data,"STATUS"),out status) || status<=0) {stop("auth");return;}
                    ready=true;
                    Send("online");
                };
                Event ring=delegate(ref string data) {
                    if(!ready || Field(data,"ISDIAL")!="0") return;
                    string phone=Regex.Replace(Field(data,"CALLERID"),@"[\s()-]","");
                    if(phone.StartsWith("+82")) phone="0"+phone.Substring(3);
                    Send(Regex.IsMatch(phone,@"^0[0-9]{8,10}$") ? "ring:"+phone : "ring");
                };
                Event connected=delegate(ref string data) {if(ready) Send("call");};
                Event ended=delegate(ref string data) {if(ready) Send("end");};
                Action network=()=>stop("network");
                ComEventsHelper.Combine(api,EventsId,105,login);
                ComEventsHelper.Combine(api,EventsId,101,ring);
                ComEventsHelper.Combine(api,EventsId,102,connected);
                ComEventsHelper.Combine(api,EventsId,103,ended);
                ComEventsHelper.Combine(api,EventsId,104,network);
                try {
                    if(test) {
                        if(Convert.ToBoolean(((dynamic)api).IsConnected())) return 5;
                        string sample="LOGINRESULT|STATUS:1";
                        login(ref sample);
                        sample="RINGEVENT|ISDIAL:0";
                        ring(ref sample);connected(ref sample);ended(ref sample);
                        return 0;
                    }
                    // 부모 종료 시 파이프가 닫힌다. 서버 업데이트 뒤 이전 회선이 남지 않게 한다.
                    var reader=new Thread(new ThreadStart(delegate {
                        try {
                            string command;
                            while((command=Console.ReadLine())!=null) {
                                if(!Regex.IsMatch(command,@"^dial 0[0-9]{8,11}$")) break;
                                string target=command.Substring(5);
                                form.BeginInvoke(new Action(delegate {
                                    try {
                                        if(!ready) { Send("dial-error"); return; }
                                        ((dynamic)api).Click2Call(target,"","");
                                        Send("dial-requested");
                                    } catch { Send("dial-error"); }
                                }));
                            }
                        } catch {}
                        try {form.BeginInvoke(new Action(Application.ExitThread));} catch {}
                    })) {IsBackground=true};
                    reader.Start();
                    tick.Tick+=delegate {
                        if(!ready) return;
                        try {
                            if(!Convert.ToBoolean(((dynamic)api).IsConnected())) stop("network");
                            else Send("alive");
                        } catch {stop("network");}
                    };
                    tick.Start();
                    try {
                        ((dynamic)api).LoginServer(credentials[0],credentials[1],"");
                        Array.Clear(credentials,0,credentials.Length);
                        if(!stopping) Application.Run();
                    } finally {
                        tick.Stop();
                        try {((dynamic)api).DisconnectServer();} catch {}
                    }
                } finally {
                    ComEventsHelper.Remove(api,EventsId,105,login);
                    ComEventsHelper.Remove(api,EventsId,101,ring);
                    ComEventsHelper.Remove(api,EventsId,102,connected);
                    ComEventsHelper.Remove(api,EventsId,103,ended);
                    ComEventsHelper.Remove(api,EventsId,104,network);
                }
            }
            return 0;
        } catch {Send("module");return 1;}
    }
}
