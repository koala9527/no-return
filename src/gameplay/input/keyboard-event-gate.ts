/** 按原生事件对象去重；同一键的下一次真实按下不受时间或键名限制。 */
export class KeyboardEventGate {
  private readonly seen = new WeakSet<Pick<KeyboardEvent, 'repeat'>>();

  /** 每个非长按事件只接受一次，不修改或强引用原生事件。 */
  accept(event: Pick<KeyboardEvent, 'repeat'>): boolean {
    if (this.seen.has(event)) return false;
    this.seen.add(event);
    return !event.repeat;
  }
}
