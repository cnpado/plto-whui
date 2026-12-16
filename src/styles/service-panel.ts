// Angular의 원본 양식은 Shadow DOM 바깥에 있으므로 슬롯에 배치한 동안만 스타일을 적용한다.
export const panelCss = `
#whui-frame > [slot] {
  display:block !important; width:100% !important; height:auto !important; min-height:0 !important;
  margin:0 !important; padding:16px !important; background:white !important; border:0 !important;
  font:13px/1.65 "Pretendard Variable",sans-serif; color:#27272a; overflow-wrap:anywhere;
}
#whui-frame > [slot], #whui-frame > [slot] * { box-sizing:border-box; }
#whui-frame > #work-detail-box[slot] { white-space:normal; overflow:auto; }
#whui-frame > #work-detail-box[slot] > p { margin-bottom:12px; font-size:14px !important; }
#whui-frame > #inquiry-box[slot] { height:100% !important; min-height:460px !important; }
#whui-frame > #inquiry-box[slot] > .row {
  display:flex !important; flex-direction:column; gap:16px; margin:0;
}
#whui-frame > #inquiry-box[slot] > .row > .col-xs-6 {
  width:100%; padding:0; float:none; min-height:0; flex:1 1 42%;
}
#whui-frame > #inquiry-box[slot] > .row > .col-xs-6:last-child { flex:1 1 58%; min-height:250px; }
#whui-frame > [slot] .a-inquiry-box-white {
  height:100%; padding:0; background:white; border:0; overflow:auto;
}
#whui-frame > [slot] .a-inquiry-box-title { font-size:15px; font-weight:600; margin:10px 0; white-space:normal; }
#whui-frame > [slot] .a-inquiry-box-text { height:auto; line-height:1.7; overflow:visible; }
#whui-frame > [slot] .a-inquiry-box-reply { position:relative; min-height:0; flex:1; border:0; }
#whui-frame > [slot] .form-control {
  border:1px solid #e4e4e7; border-radius:6px; margin:0 0 8px; box-shadow:none; font-size:13px;
}
#whui-frame > [slot] .form-control:focus { border-color:#456ce8; }
#whui-frame > [slot] .a-inquiry-box-reply button { border-radius:6px !important; font-size:13px; }
#whui-frame > [slot] .a-inquiry-box-reply .btn-primary { background:#345fee; border-color:#345fee; }
`
