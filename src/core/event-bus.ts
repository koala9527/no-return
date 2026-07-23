/**
 * EventBus —— 类型化发布订阅(ADR-002 事件总线所有权)。
 *
 * 见 `docs/architecture/adr-002-event-bus-combat-resolution.md`、control-manifest
 * 「事件唯一发布者」契约(combat 发 PLAYER_DIED/PARRY_SUCCESS…;weapon 发 DURABILITY_CHANGED…)。
 *
 * - 泛型 `Events` 事件名→载荷类型映射,编译期约束 emit/on 载荷一致。
 * - 场景 `shutdown()` 调 `clear()`(或 `off()`)避免双订阅 / 回调打到已销毁对象(Phaser tween 拆卸footgun)。
 * - 纯逻辑、无引擎依赖,可注入单测。
 */
export type EventHandler<T> = (payload: T) => void;

export class EventBus<Events extends Record<string, unknown>> {
  private readonly handlers = new Map<keyof Events, Set<EventHandler<unknown>>>();

  /** 订阅事件。 */
  on<K extends keyof Events>(event: K, handler: EventHandler<Events[K]>): void {
    let set = this.handlers.get(event);
    if (set === undefined) {
      set = new Set();
      this.handlers.set(event, set);
    }
    set.add(handler as EventHandler<unknown>);
  }

  /** 退订(幂等)。 */
  off<K extends keyof Events>(event: K, handler: EventHandler<Events[K]>): void {
    this.handlers.get(event)?.delete(handler as EventHandler<unknown>);
  }

  /** 发布。当帧同步分发给快照的订阅者集合(分发期间增删不影响本次)。 */
  emit<K extends keyof Events>(event: K, payload: Events[K]): void {
    const set = this.handlers.get(event);
    if (set === undefined) {
      return;
    }
    for (const handler of [...set]) {
      (handler as EventHandler<Events[K]>)(payload);
    }
  }

  /** 某事件是否有订阅者。 */
  hasListeners<K extends keyof Events>(event: K): boolean {
    const set = this.handlers.get(event);
    return set !== undefined && set.size > 0;
  }

  /** 清空所有订阅(场景 shutdown)。 */
  clear(): void {
    this.handlers.clear();
  }
}
