/** 화면에 줄 값은 스타일 클래스·플토 데이터·실행 권한과 분리한다. */
export type Tone = "success" | "danger" | "warning" | "info" | "violet" | "muted" | null
export type StatusValue = { text: string; tone: Tone }
