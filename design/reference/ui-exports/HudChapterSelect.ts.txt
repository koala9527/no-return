import type { WidgetMountOptions } from "../types/UiState";
import type { WidgetAPI } from "../core/WidgetManager";
import type { GameAPI } from "../Game";

export const HUD_IMAGE_URL = "https://assets.capybara.build/0YXYFrXR4GcxPn9O/hud_chapter_select_image-edit-76e610ba-973a-445f-b607-a376a2959dd5.png";

export const HUD_REGIONS = {
  chapter1: {
    id: "chapter-1",
    label: "Chapter 1 (血夜)",
    type: "button",
    bbox: [414, 58, 730, 204],
    style: "left: 5.8%; top: 41.4%; width: 14.6%; height: 31.6%;",
    gameplayFunction: "Select and load Chapter 1 (血夜)"
  },
  chapter2: {
    id: "chapter-2",
    label: "Chapter 2 (孤城)",
    type: "button",
    bbox: [414, 204, 730, 352],
    style: "left: 20.4%; top: 41.4%; width: 14.8%; height: 31.6%;",
    gameplayFunction: "Select and load Chapter 2 (孤城)"
  },
  chapter3: {
    id: "chapter-3",
    label: "Chapter 3 (黑市)",
    type: "button",
    bbox: [414, 352, 730, 501],
    style: "left: 35.2%; top: 41.4%; width: 14.9%; height: 31.6%;",
    gameplayFunction: "Select and load Chapter 3 (黑市)"
  },
  chapter4: {
    id: "chapter-4",
    label: "Chapter 4 (北荒)",
    type: "button",
    bbox: [414, 501, 730, 649],
    style: "left: 50.1%; top: 41.4%; width: 14.8%; height: 31.6%;",
    gameplayFunction: "Select and load Chapter 4 (北荒)"
  },
  chapter5: {
    id: "chapter-5",
    label: "Chapter 5 (皇城)",
    type: "button",
    bbox: [414, 649, 730, 796],
    style: "left: 64.9%; top: 41.4%; width: 14.7%; height: 31.6%;",
    gameplayFunction: "Select and load Chapter 5 (皇城)"
  },
  chapter6: {
    id: "chapter-6",
    label: "Chapter 6 (无归)",
    type: "button",
    bbox: [414, 796, 730, 942],
    style: "left: 79.6%; top: 41.4%; width: 14.6%; height: 31.6%;",
    gameplayFunction: "Select and load Chapter 6 (无归)"
  }
} as const;

// Types for Chapter Data to guide downstream devs
export interface ChapterState {
  id: number;
  title: string;
  subtitle: string;
  isLocked: boolean;
  isActive: boolean;
}

/**
 * Triggered when a chapter panel is clicked.
 */
function onChapterSelect(api: WidgetAPI<GameAPI>, chapterId: number): void {
  // TODO: wire to game — load chapter data, play sound effects, and transition scene
  console.log(`[ChapterSelect] Selected chapter: ${chapterId}`);
}

export function createChapterSelectWidget(options?: WidgetMountOptions) {
  let rootWrapper: HTMLElement | null = null;

  return {
    id: "chapter-select",
    zIndex: 50,
    ...(options?.ui ? { ui: options.ui } : {}),

    mount(api: WidgetAPI<GameAPI>) {
      rootWrapper = document.createElement("div");
      // MODAL layout: centers the unrolled scroll in a letterboxed/pillarboxed 3:2 viewport frame.
      rootWrapper.className = "absolute inset-0 pointer-events-none flex items-center justify-center overflow-hidden bg-stone-950/20";
      
      rootWrapper.innerHTML = `
        <!-- Main aspect-locked container matching HUD asset dimension limits -->
        <div class="relative overflow-hidden aspect-[3/2] select-none" 
             style="width: min(100vw, calc(100vh * 1536 / 1024)); height: min(100vh, calc(100vw * 1024 / 1536)); max-width: 1536px; max-height: 1024px;">
          
          <!-- Background Handscroll Artwork -->
          <img src="${HUD_IMAGE_URL}" alt="Chapter Select Map" class="absolute inset-0 w-full h-full object-fill pointer-events-none" />
          
          <!-- Chapter 1 Panel (button) -->
          <button id="chapter-btn-1" data-hud-region="chapter-1"
            class="group absolute pointer-events-auto flex flex-col items-center justify-center transition-all duration-300 outline-none"
            style="${HUD_REGIONS.chapter1.style}">
            <!-- Wet-ink selector frame & text container -->
            <div class="w-full h-full border border-stone-800/0 hover:border-stone-800/20 rounded hover:bg-stone-900/5 active:bg-stone-900/10 hover:shadow-[inset_0_0_20px_rgba(0,0,0,0.15)] flex flex-col items-center justify-center transition duration-200">
              <div class="flex flex-col items-center select-none" style="writing-mode: vertical-rl; text-orientation: upright;">
                <span data-ui="chapter-num" class="font-serif text-lg md:text-xl font-bold text-stone-900 tracking-widest transition duration-200 group-hover:text-red-800">第一章</span>
                <span data-ui="chapter-title" class="font-serif text-2xl md:text-3xl font-extrabold text-stone-900 tracking-normal mt-2 transition duration-200 group-hover:text-red-800">血夜</span>
              </div>
              <!-- Locked indicator overlay (Dynamic hidden state in update) -->
              <div data-ui="lock-indicator" class="absolute inset-0 flex items-center justify-center bg-stone-100/30 backdrop-blur-[1px] hidden">
                <span class="text-stone-500/80 text-xl font-serif">🔒</span>
              </div>
            </div>
          </button>

          <!-- Chapter 2 Panel (button) -->
          <button id="chapter-btn-2" data-hud-region="chapter-2"
            class="group absolute pointer-events-auto flex flex-col items-center justify-center transition-all duration-300 outline-none"
            style="${HUD_REGIONS.chapter2.style}">
            <div class="w-full h-full border border-stone-800/0 hover:border-stone-800/20 rounded hover:bg-stone-900/5 active:bg-stone-900/10 hover:shadow-[inset_0_0_20px_rgba(0,0,0,0.15)] flex flex-col items-center justify-center transition duration-200">
              <div class="flex flex-col items-center select-none" style="writing-mode: vertical-rl; text-orientation: upright;">
                <span data-ui="chapter-num" class="font-serif text-lg md:text-xl font-bold text-stone-900 tracking-widest transition duration-200 group-hover:text-red-800">第二章</span>
                <span data-ui="chapter-title" class="font-serif text-2xl md:text-3xl font-extrabold text-stone-900 tracking-normal mt-2 transition duration-200 group-hover:text-red-800">孤城</span>
              </div>
              <div data-ui="lock-indicator" class="absolute inset-0 flex items-center justify-center bg-stone-100/30 backdrop-blur-[1px] hidden">
                <span class="text-stone-500/80 text-xl font-serif">🔒</span>
              </div>
            </div>
          </button>

          <!-- Chapter 3 Panel (button) -->
          <button id="chapter-btn-3" data-hud-region="chapter-3"
            class="group absolute pointer-events-auto flex flex-col items-center justify-center transition-all duration-300 outline-none"
            style="${HUD_REGIONS.chapter3.style}">
            <div class="w-full h-full border border-stone-800/0 hover:border-stone-800/20 rounded hover:bg-stone-900/5 active:bg-stone-900/10 hover:shadow-[inset_0_0_20px_rgba(0,0,0,0.15)] flex flex-col items-center justify-center transition duration-200">
              <div class="flex flex-col items-center select-none" style="writing-mode: vertical-rl; text-orientation: upright;">
                <span data-ui="chapter-num" class="font-serif text-lg md:text-xl font-bold text-stone-900 tracking-widest transition duration-200 group-hover:text-red-800">第三章</span>
                <span data-ui="chapter-title" class="font-serif text-2xl md:text-3xl font-extrabold text-stone-900 tracking-normal mt-2 transition duration-200 group-hover:text-red-800">黑市</span>
              </div>
              <div data-ui="lock-indicator" class="absolute inset-0 flex items-center justify-center bg-stone-100/30 backdrop-blur-[1px] hidden">
                <span class="text-stone-500/80 text-xl font-serif">🔒</span>
              </div>
            </div>
          </button>

          <!-- Chapter 4 Panel (button) -->
          <button id="chapter-btn-4" data-hud-region="chapter-4"
            class="group absolute pointer-events-auto flex flex-col items-center justify-center transition-all duration-300 outline-none"
            style="${HUD_REGIONS.chapter4.style}">
            <div class="w-full h-full border border-stone-800/0 hover:border-stone-800/20 rounded hover:bg-stone-900/5 active:bg-stone-900/10 hover:shadow-[inset_0_0_20px_rgba(0,0,0,0.15)] flex flex-col items-center justify-center transition duration-200">
              <div class="flex flex-col items-center select-none" style="writing-mode: vertical-rl; text-orientation: upright;">
                <span data-ui="chapter-num" class="font-serif text-lg md:text-xl font-bold text-stone-900 tracking-widest transition duration-200 group-hover:text-red-800">第四章</span>
                <span data-ui="chapter-title" class="font-serif text-2xl md:text-3xl font-extrabold text-stone-900 tracking-normal mt-2 transition duration-200 group-hover:text-red-800">北荒</span>
              </div>
              <div data-ui="lock-indicator" class="absolute inset-0 flex items-center justify-center bg-stone-100/30 backdrop-blur-[1px] hidden">
                <span class="text-stone-500/80 text-xl font-serif">🔒</span>
              </div>
            </div>
          </button>

          <!-- Chapter 5 Panel (button) -->
          <button id="chapter-btn-5" data-hud-region="chapter-5"
            class="group absolute pointer-events-auto flex flex-col items-center justify-center transition-all duration-300 outline-none"
            style="${HUD_REGIONS.chapter5.style}">
            <div class="w-full h-full border border-stone-800/0 hover:border-stone-800/20 rounded hover:bg-stone-900/5 active:bg-stone-900/10 hover:shadow-[inset_0_0_20px_rgba(0,0,0,0.15)] flex flex-col items-center justify-center transition duration-200">
              <div class="flex flex-col items-center select-none" style="writing-mode: vertical-rl; text-orientation: upright;">
                <span data-ui="chapter-num" class="font-serif text-lg md:text-xl font-bold text-stone-900 tracking-widest transition duration-200 group-hover:text-red-800">第五章</span>
                <span data-ui="chapter-title" class="font-serif text-2xl md:text-3xl font-extrabold text-stone-900 tracking-normal mt-2 transition duration-200 group-hover:text-red-800">皇城</span>
              </div>
              <div data-ui="lock-indicator" class="absolute inset-0 flex items-center justify-center bg-stone-100/30 backdrop-blur-[1px] hidden">
                <span class="text-stone-500/80 text-xl font-serif">🔒</span>
              </div>
            </div>
          </button>

          <!-- Chapter 6 Panel (button) -->
          <button id="chapter-btn-6" data-hud-region="chapter-6"
            class="group absolute pointer-events-auto flex flex-col items-center justify-center transition-all duration-300 outline-none"
            style="${HUD_REGIONS.chapter6.style}">
            <div class="w-full h-full border border-stone-800/0 hover:border-stone-800/20 rounded hover:bg-stone-900/5 active:bg-stone-900/10 hover:shadow-[inset_0_0_20px_rgba(0,0,0,0.15)] flex flex-col items-center justify-center transition duration-200">
              <div class="flex flex-col items-center select-none" style="writing-mode: vertical-rl; text-orientation: upright;">
                <span data-ui="chapter-num" class="font-serif text-lg md:text-xl font-bold text-stone-900 tracking-widest transition duration-200 group-hover:text-red-800">第六章</span>
                <span data-ui="chapter-title" class="font-serif text-2xl md:text-3xl font-extrabold text-stone-900 tracking-normal mt-2 transition duration-200 group-hover:text-red-800">无归</span>
              </div>
              <div data-ui="lock-indicator" class="absolute inset-0 flex items-center justify-center bg-stone-100/30 backdrop-blur-[1px] hidden">
                <span class="text-stone-500/80 text-xl font-serif">🔒</span>
              </div>
            </div>
          </button>

        </div>
      `;

      // Wire up interactions safely
      for (let i = 1; i <= 6; i++) {
        rootWrapper.querySelector(`#chapter-btn-${i}`)?.addEventListener("click", (e) => {
          e.preventDefault();
          onChapterSelect(api, i);
        });
      }

      return rootWrapper;
    },

    update(api: WidgetAPI<GameAPI>) {
      if (!rootWrapper) return;

      // TODO: wire real logic to game engine - standard template draft below:
      //
      // const chapters: ChapterState[] = api.game.getChaptersList?.() || [
      //   { id: 1, title: "血夜", subtitle: "第一章", isLocked: false, isActive: false },
      //   { id: 2, title: "孤城", subtitle: "第二章", isLocked: false, isActive: true },
      //   { id: 3, title: "黑市", subtitle: "第三章", isLocked: true, isActive: false },
      //   { id: 4, title: "北荒", subtitle: "第四章", isLocked: true, isActive: false },
      //   { id: 5, title: "皇城", subtitle: "第五章", isLocked: true, isActive: false },
      //   { id: 6, title: "无归", subtitle: "第六章", isLocked: true, isActive: false },
      // ];
      //
      // chapters.forEach((ch) => {
      //   const btn = rootWrapper!.querySelector(`#chapter-btn-${ch.id}`) as HTMLButtonElement | null;
      //   if (!btn) return;
      //
      //   const innerContainer = btn.firstElementChild as HTMLElement | null;
      //   const titleEl = btn.querySelector('[data-ui="chapter-title"]') as HTMLElement | null;
      //   const numEl = btn.querySelector('[data-ui="chapter-num"]') as HTMLElement | null;
      //   const lockIndicator = btn.querySelector('[data-ui="lock-indicator"]') as HTMLElement | null;
      //
      //   // Sync standard texts dynamic updates
      //   if (titleEl) titleEl.innerText = ch.title;
      //   if (numEl) numEl.innerText = ch.subtitle;
      //
      //   // Set display style based on Lock State
      //   if (ch.isLocked) {
      //     btn.classList.add("pointer-events-none");
      //     innerContainer?.classList.add("opacity-40");
      //     lockIndicator?.classList.remove("hidden");
      //   } else {
      //     btn.classList.remove("pointer-events-none");
      //     innerContainer?.classList.remove("opacity-40");
      //     lockIndicator?.classList.add("hidden");
      //   }
      //
      //   // Set visual frame based on selection/active status
      //   if (ch.isActive) {
      //     innerContainer?.classList.add("border-red-800/60", "bg-red-950/5", "shadow-[inset_0_0_25px_rgba(153,27,27,0.15)]");
      //   } else {
      //     innerContainer?.classList.remove("border-red-800/60", "bg-red-950/5", "shadow-[inset_0_0_25px_rgba(153,27,27,0.15)]");
      //   }
      // });
    },

    blocksWorldInput: () => true,
  };
}