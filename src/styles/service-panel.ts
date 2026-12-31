// Angular의 원본 양식은 Shadow DOM 바깥에 있으므로 슬롯에 배치한 동안만 스타일을 적용한다.
export const panelCss = `
#whui-frame > [slot] {
  display:block !important; width:100% !important; height:auto !important; min-height:0 !important;
  margin:0 !important; padding:16px !important; background:var(--background) !important; border:0 !important;
  font:inherit; color:var(--foreground); overflow-wrap:anywhere;
}
#whui-frame > [slot], #whui-frame > [slot] * { box-sizing:border-box; }
#whui-frame > #work-detail-box[slot] { white-space:normal; overflow:auto; }
#whui-frame > #work-detail-box[slot] > p { margin-bottom:12px; font-size:var(--text-body) !important; }
#whui-frame > #inquiry-box[slot] { height:100% !important; min-height:460px !important; }
#whui-frame > #inquiry-box[slot] > .row {
  display:flex !important; flex-direction:column; gap:16px; margin:0;
}
#whui-frame > #inquiry-box[slot] > .row > .col-xs-6 {
  width:100%; padding:0; float:none; min-height:0; flex:1 1 42%;
}
#whui-frame > #inquiry-box[slot] > .row > .col-xs-6:last-child { flex:1 1 58%; min-height:248px; }
#whui-frame > [slot] .a-inquiry-box-white {
  height:100%; padding:0; background:var(--background); border:0; overflow:auto;
}
#whui-frame > [slot] .a-inquiry-box-title {
  font-family:var(--font-sans); font-size:var(--text-body); font-weight:var(--font-weight-semibold);
  line-height:var(--text-body--line-height); letter-spacing:var(--text-body--letter-spacing);
  margin:12px 0; white-space:normal;
}
#whui-frame > [slot] .a-inquiry-box-text { height:auto; line-height:1.7; overflow:visible; }
#whui-frame > [slot] .a-inquiry-box-reply { position:relative; min-height:0; flex:1; border:0; }
#whui-frame > #inquiry-box[slot] .form-control { margin:0 0 8px; }
#whui-frame > #inquiry-box[slot] :is(select,input).form-control,
#whui-frame > #inquiry-box[slot] .a-inquiry-box-reply button { height:32px !important; padding:0 12px !important; }
`
