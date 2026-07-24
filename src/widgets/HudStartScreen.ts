import type { WidgetMountOptions } from "../types/UiState";
import type { WidgetAPI } from "../core/WidgetManager";
import type { GameAPI } from "../Game";

export const HUD_IMAGE_URL = "https://assets.capybara.build/0YXYFrXR4GcxPn9O/hud_start_screen_image-edit-75cda81a-d083-47a6-bf07-bf8d0b8309f7.png";

export const HUD_REGIONS = {
  menuCanvasScroll: {
    id: "menu-canvas-scroll",
    label: "Menu Canvas Scroll",
    type: "container",
    bbox: [36, 567, 882, 874],
    style: "left: 56.7%; top: 3.6%; width: 30.7%; height: 84.6%;",
    gameplayFunction: "Serves as the dedicated background region where the dynamic game title and menu options (Start, Chapters, Settings) are overlaid during gameplay."
  },
  embeddedSword: {
    id: "embedded-sword",
    label: "Embedded Sword",
    type: "icon",
    bbox: [632, 693, 935, 796],
    style: "left: 69.3%; top: 63.2%; width: 10.3%; height: 30.3%;",
    gameplayFunction: "Focal art element representing the weapon, which can trigger entrance animations or start-game transitions upon screen interaction."
  },
  cinnabarSealStamp: {
    id: "cinnabar-seal-stamp",
    label: "Cinnabar Seal Stamp",
    type: "icon",
    bbox: [890, 37, 936, 68],
    style: "left: 3.7%; top: 89.0%; width: 3.1%; height: 4.6%;",
    gameplayFunction: "Cosmetic seal that acts as a studio brand logo, commonly interactive in gallery or info screens."
  }
} as const;

// Calligraphy and ink aesthetics helper variables
const THEME_COLORS = {
  cinnabar: "#A6231A",
  inkDark: "#1F1F1F",
  inkLight: "#686868",
  parchmentHover: "rgba(166, 35, 26, 0.04)"
};

// --- STUB INTERACTIVE HANDLERS ---
function onMenuOptionClick(optionId: string, api: WidgetAPI<GameAPI>): void {
  // TODO: wire to game — navigate to start game, load chapters, or open options/settings
  console.log(`[Start Screen] Menu option selected: ${optionId}`);
}

function onSwordClick(api: WidgetAPI<GameAPI>): void {
  // TODO: wire to game — trigger cinematic slash animation or quick-start game
  console.log("[Start Screen] Sword clicked. Fast starting / weapon anim triggered.");
}

function onSealClick(api: WidgetAPI<GameAPI>): void {
  // TODO: wire to game — open credits or studio info dialog
  console.log("[Start Screen] Cinnabar seal clicked. Opening credits/studio info.");
}

function onBackgroundClick(api: WidgetAPI<GameAPI>): void {
  // TODO: wire to game — advance screen or play ambient atmospheric sound
  console.log("[Start Screen] Generic screen background interaction.");
}

export function createStartScreenWidget(options?: WidgetMountOptions) {
  let rootWrapper: HTMLElement | null = null;

  return {
    id: "start-screen-hud",
    zIndex: 10,
    ...(options?.ui ? { ui: options.ui } : {}),

    mount(api: WidgetAPI<GameAPI>) {
      // MODAL / FULL SCREEN TITLE: Sized to viewport with responsive aspect-ratio lock
      rootWrapper = document.createElement("div");
      rootWrapper.className = "absolute inset-0 pointer-events-none flex items-center justify-center overflow-hidden bg-[#E6DCC5]";
      
      rootWrapper.innerHTML = `
        <style>
          /* Traditional font stacks for beautiful ink wash typography */
          .calligraphy-title {
            font-family: "STKaiti", "Kaiti SC", "KaiTi", "SimSun", Georgia, serif;
            letter-spacing: 0.15em;
            writing-mode: vertical-rl;
            text-orientation: upright;
            text-shadow: 1px 1px 2px rgba(0,0,0,0.1), 0 0 12px rgba(166, 35, 26, 0.05);
          }
          .calligraphy-menu {
            font-family: "STKaiti", "Kaiti SC", "KaiTi", "SimSun", Georgia, serif;
            writing-mode: vertical-rl;
            text-orientation: upright;
          }
          @keyframes pulse-ink {
            0%, 100% { opacity: 0.4; transform: scale(1); }
            50% { opacity: 0.65; transform: scale(1.03); }
          }
          @keyframes soft-shimmer {
            0% { filter: drop-shadow(0 0 0px rgba(166, 35, 26, 0)); }
            50% { filter: drop-shadow(0 0 8px rgba(166, 35, 26, 0.45)); }
            100% { filter: drop-shadow(0 0 0px rgba(166, 35, 26, 0)); }
          }
          .sword-glow:hover {
            animation: soft-shimmer 2s infinite ease-in-out;
          }
          .pulse-ring {
            animation: pulse-ink 3s infinite ease-in-out;
          }
        </style>

        <!-- Inner responsive wrapper locking 1536x1024 display coordinates (3:2) -->
        <div class="relative overflow-hidden shadow-2xl transition-all duration-700 aspect-[3/2] pointer-events-auto"
             style="width: min(100vw, calc(100vh * 1536 / 1024)); height: min(100vh, calc(100vw * 1024 / 1536)); max-width: 1536px; max-height: 1024px;"
             id="start-screen-container">
          
          <!-- Background Title Painting -->
          <img src="${HUD_IMAGE_URL}" alt="Start Screen Painting" class="absolute inset-0 w-full h-full object-fill pointer-events-none select-none" />

          <!-- Backplate Generic Click Area -->
          <div id="bg-click-surface" class="absolute inset-0 z-0 cursor-pointer pointer-events-auto opacity-0"></div>

          <!-- ============================================ -->
          <!-- REGION: Menu Canvas Scroll (Title & Options) -->
          <!-- ============================================ -->
          <!-- {Menu Canvas Scroll} (container): Dedicated dynamic text and menus -->
          <div id="${HUD_REGIONS.menuCanvasScroll.id}" data-hud-region="menuCanvasScroll"
               class="absolute flex flex-row-reverse justify-around items-center py-12 px-6 pointer-events-none z-10 transition-all duration-300"
               style="${HUD_REGIONS.menuCanvasScroll.style}">
            
            <!-- Dynamic Game Title "无归" -->
            <div class="calligraphy-title select-none text-neutral-800 font-bold select-none text-6xl md:text-7xl lg:text-8xl xl:text-9xl h-full flex items-center justify-center pointer-events-auto hover:text-red-900 transition-colors duration-500 cursor-default"
                 title="无归 (No Return)">
              无归
            </div>

            <!-- Vertical Menu Options Container -->
            <div class="calligraphy-menu flex flex-row-reverse space-x-reverse space-x-6 lg:space-x-12 h-3/5 items-center justify-center font-semibold text-lg md:text-xl lg:text-2xl xl:text-3xl text-neutral-700 select-none">
              
              <!-- Start Game Button -->
              <button data-menu-action="start"
                      class="pointer-events-auto flex items-center justify-center border border-transparent hover:border-red-900/20 hover:bg-neutral-900/5 hover:text-red-800 rounded px-2 py-4 transition-all duration-300 cursor-pointer group">
                <span class="group-hover:scale-105 transition-transform duration-200">开始游戏</span>
              </button>

              <!-- Chapters Button -->
              <button data-menu-action="chapters"
                      class="pointer-events-auto flex items-center justify-center border border-transparent hover:border-red-900/20 hover:bg-neutral-900/5 hover:text-red-800 rounded px-2 py-4 transition-all duration-300 cursor-pointer group">
                <span class="group-hover:scale-105 transition-transform duration-200">章节选择</span>
              </button>

              <!-- Settings Button -->
              <button data-menu-action="settings"
                      class="pointer-events-auto flex items-center justify-center border border-transparent hover:border-red-900/20 hover:bg-neutral-900/5 hover:text-red-800 rounded px-2 py-4 transition-all duration-300 cursor-pointer group">
                <span class="group-hover:scale-105 transition-transform duration-200">设置选项</span>
              </button>

            </div>
          </div>

          <!-- ============================================ -->
          <!-- REGION: Embedded Sword -->
          <!-- ============================================ -->
          <!-- {Embedded Sword} (icon): Focal element that triggers animations or quickstart -->
          <div id="${HUD_REGIONS.embeddedSword.id}" data-hud-region="embeddedSword"
               class="absolute pointer-events-auto cursor-pointer sword-glow group transition-all duration-300 z-10 flex items-center justify-center"
               style="${HUD_REGIONS.embeddedSword.style}">
            
            <!-- Transparent button mapped over the painting asset with visual hover affordance -->
            <button class="w-full h-full rounded-full flex items-center justify-center focus:outline-none"
                    aria-label="Plunged Sword Interaction">
              <!-- Aesthetic ring that pulse-glows on hover -->
              <div class="w-16 h-16 border-2 border-red-800/0 rounded-full opacity-0 group-hover:opacity-100 group-hover:border-red-800/30 transition-all duration-500 scale-90 group-hover:scale-110 flex items-center justify-center">
                <div class="w-12 h-12 bg-red-900/10 rounded-full blur-md"></div>
              </div>
            </button>
          </div>

          <!-- ============================================ -->
          <!-- REGION: Cinnabar Seal Stamp -->
          <!-- ============================================ -->
          <!-- {Cinnabar Seal Stamp} (icon): Branding/Logo watermark info panel -->
          <div id="${HUD_REGIONS.cinnabarSealStamp.id}" data-hud-region="cinnabarSealStamp"
               class="absolute pointer-events-auto cursor-pointer group transition-all duration-300 z-10"
               style="${HUD_REGIONS.cinnabarSealStamp.style}">
            
            <!-- Soft red atmospheric feedback to indicate clickability -->
            <button class="w-full h-full rounded focus:outline-none relative flex items-center justify-center"
                    aria-label="Studio Brand Seal Information">
              <span class="absolute inset-0 bg-red-600/0 group-hover:bg-red-600/10 border border-transparent group-hover:border-red-600/30 rounded transition-all duration-300"></span>
              <span class="absolute w-8 h-8 rounded-full border border-red-600/0 group-hover:border-red-600/20 pulse-ring opacity-0 group-hover:opacity-100 transition-opacity duration-300 pointer-events-none"></span>
            </button>
          </div>

        </div>
      `;

      // --- REGISTER EVENT LISTENERS ---

      // Global Screen Click (when not clicking other HUD regions)
      rootWrapper.querySelector("#bg-click-surface")?.addEventListener("click", (e) => {
        e.preventDefault();
        onBackgroundClick(api);
      });

      // Menu interactions
      const menuContainer = rootWrapper.querySelector(`#${HUD_REGIONS.menuCanvasScroll.id}`);
      if (menuContainer) {
        menuContainer.querySelectorAll("[data-menu-action]").forEach((button) => {
          button.addEventListener("click", (e) => {
            e.stopPropagation();
            e.preventDefault();
            const action = (button as HTMLElement).getAttribute("data-menu-action");
            if (action) {
              onMenuOptionClick(action, api);
            }
          });
        });
      }

      // Sword trigger
      rootWrapper.querySelector(`#${HUD_REGIONS.embeddedSword.id}`)?.addEventListener("click", (e) => {
        e.stopPropagation();
        e.preventDefault();
        onSwordClick(api);
      });

      // Seal trigger
      rootWrapper.querySelector(`#${HUD_REGIONS.cinnabarSealStamp.id}`)?.addEventListener("click", (e) => {
        e.stopPropagation();
        e.preventDefault();
        onSealClick(api);
      });

      return rootWrapper;
    },

    update(api: WidgetAPI<GameAPI>) {
      if (!rootWrapper) return;

      // TODO: wire to game — handle screen state updates, audio state, language changes
      // This is a stub placeholder representing the sync loop:
      //
      // const activeLanguage = api.game.getCurrentLanguage();
      // const dynamicTitle = rootWrapper.querySelector('.calligraphy-title') as HTMLElement | null;
      // if (dynamicTitle) {
      //   dynamicTitle.textContent = activeLanguage === 'en' ? 'NO RETURN' : '无归';
      // }
    },

    blocksWorldInput: () => true, // Prevents game field interactions behind this modal
  };
}