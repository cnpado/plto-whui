// 사용자가 골라서 넘길 수 있는 문제. 선택한 skip을 더해 같은 작업을 다시 실행한다.
export type Choice = { label: string; skip: string[] }
export type IssueItem = { name: string; details: string[] }

export class ShipmentIssue extends Error {
  constructor(readonly title: string, message: string, readonly items: IssueItem[], readonly choices: Choice[]) {
    super(message)
    this.name = "ShipmentIssue"
  }
}

export const noSkip: ReadonlySet<string> = new Set()
