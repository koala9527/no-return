import type { WidgetMountOptions } from "../types/UiState";
import type { WidgetAPI } from "../core/WidgetManager";
import type { GameAPI } from "../Game";

export const HUD_IMAGE_URL = "https://assets.capybara.build/0YXYFrXR4GcxPn9O/hud_battle_widgets_prop_pickup_chevron_5.png";

// Display resolution calibration: Original 145x126px (within standard corner/context widget limits 100-200px)
// It is preserved at native resolution for crisp UI rendering.
const DISPLAY_WIDTH = 145;
const DISPLAY_HEIGHT = 126;

export const HUD_REGIONS = {
  pickupPromptChevronAnchor: {
    id: "pickup-prompt-chevron-anchor",
    label: "Pickup Prompt Chevron Anchor",
    type: "container",
    bbox: [20, 24, 980, 976],
    style: "position: absolute; left: 2.4%; top: 2.0%; width: 95.2%; height: 96.0%;",
    gameplayFunction: "Acts as the background anchor/container that displays the dynamic action key prompt to interactively pick up items when close enough to them."
  }
} as const;

/**
 * Triggered when the user clicks or triggers the active pickup prompt.
 */
function onPickupActionTriggered(api: WidgetAPI<GameAPI>): void {
  // TODO: wire to game — Execute pickup action for targeted/closest interactive object
  console.log("[HUD Widget] Pickup action triggered via dynamic prompt.");
}

/**
 * Creates the Pickup Prompt HUD widget.
 * Features customizable scale/opacity transitions mimicking state changes (active/dismissed).
 */
export function createPickupPromptWidget(options?: WidgetMountOptions) {
  let rootWrapper: HTMLElement | null = null;
  let isPromptActive = false;

  return {
    id: "pickup-prompt-hud",
    zIndex: 90,
    ...(options?.ui ? { ui: options.ui } : {}),

    mount(api: WidgetAPI<GameAPI>) {
      // PERSISTENT: Anchored towards the bottom-center of the gameplay view (contextual action zone)
      rootWrapper = document.createElement("div");
      rootWrapper.className = "absolute bottom-1/3 left-1/2 -translate-x-1/2 pointer-events-none transition-all duration-300 ease-out transform scale-95 opacity-0";
      rootWrapper.setAttribute("data-ui", "pickup-prompt-root");
      
      rootWrapper.innerHTML = `
        <!-- Fixed pixel dimensions — aspect ratio preserved exactly -->
        <div class="relative overflow-visible" style="width: ${DISPLAY_WIDTH}px; height: ${DISPLAY_HEIGHT}px;">
          
          <!-- Background droplet chevron texture -->
          <img src="${HUD_IMAGE_URL}" alt="Chevron Prompt BG" class="absolute inset-0 w-full h-full object-fill pointer-events-none select-none" />
          
          <!-- Interactive anchor overlay with custom BitmapText styling -->
          <!-- ${HUD_REGIONS.pickupPromptChevronAnchor.label} (${HUD_REGIONS.pickupPromptChevronAnchor.type}): ${HUD_REGIONS.pickupPromptChevronAnchor.gameplayFunction} -->
          <button 
            id="${HUD_REGIONS.pickupPromptChevronAnchor.id}"
            data-hud-region="${HUD_REGIONS.pickupPromptChevronAnchor.id}"
            class="pointer-events-auto absolute flex flex-col items-center justify-center rounded-full group focus:outline-none transition-all duration-200"
            style="${HUD_REGIONS.pickupPromptChevronAnchor.style}"
            title="Interact to Pick Up"
          >
            <!-- Outer dynamic highlight/ripple ring -->
            <span class="absolute inset-0 rounded-full border border-white/0 group-hover:border-white/20 group-hover:scale-105 group-active:scale-95 transition-all duration-300 pointer-events-none"></span>

            <!-- BitmapText styled Key Prompt Container -->
            <div class="relative flex flex-col items-center justify-center -translate-y-1">
              <!-- Animated Glow behind key -->
              <div class="absolute w-12 h-12 rounded-full bg-white/5 blur-md group-hover:bg-white/15 transition-all duration-300"></div>
              
              <!-- Action Key Indicator (simulating high-contrast retro monospace BitmapText font style) -->
              <span 
                data-ui="pickup-key-cap"
                class="relative text-2xl font-black text-slate-100 tracking-wider font-mono select-none drop-shadow-[0_2px_4px_rgba(0,0,0,0.8)] drop-shadow-[0_0_8px_rgba(255,255,255,0.4)] group-hover:text-white group-active:translate-y-[1px] transition-transform"
                style="font-family: 'Courier New', Courier, monospace;"
              >
                E
              </span>
              
              <!-- Subtext Action Label -->
              <span 
                data-ui="pickup-label"
                class="mt-1 text-[9px] font-bold text-slate-300 tracking-widest uppercase select-none drop-shadow-[0_1px_2px_rgba(0,0,0,0.9)] opacity-90 group-hover:text-white group-hover:opacity-100 transition-opacity"
              >
                PICKUP
              </span>
            </div>
            
          </button>
        </div>

        <!-- Inline Developer Preview Tooltip & State togglers for downstream devs -->
        <div class="absolute top-full left-1/2 -translate-x-1/2 mt-4 flex gap-2 pointer-events-auto">
          <button 
            data-trigger="toggle-prompt"
            class="px-2 py-0.5 text-[9px] bg-slate-900/95 border border-slate-700 hover:border-slate-500 rounded text-slate-400 hover:text-white transition whitespace-nowrap"
            title="Preview prompt activation state in development shell"
          >
            [Dev: Toggle Active]
          </button>
        </div>
      `;

      // Setup Event Listeners
      const anchorElement = rootWrapper.querySelector(`#${HUD_REGIONS.pickupPromptChevronAnchor.id}`);
      anchorElement?.addEventListener("click", (e) => {
        e.preventDefault();
        onPickupActionTriggered(api);
      });

      // Simple Dev toggler listener to demonstrate HUD scale/opacity state transitions
      const toggleBtn = rootWrapper.querySelector('[data-trigger="toggle-prompt"]');
      toggleBtn?.addEventListener("click", (e) => {
        e.preventDefault();
        e.stopPropagation();
        isPromptActive = !isPromptActive;
        if (rootWrapper) {
          if (isPromptActive) {
            rootWrapper.classList.remove("opacity-0", "scale-95");
            rootWrapper.classList.add("opacity-100", "scale-100");
          } else {
            rootWrapper.classList.remove("opacity-100", "scale-100");
            rootWrapper.classList.add("opacity-0", "scale-95");
          }
        }
      });

      return rootWrapper;
    },

    update(api: WidgetAPI<GameAPI>) {
      if (!rootWrapper) return;

      // TODO: Downstream Game API Data Binding
      // Fetch dynamic configuration, binding key, or visibility changes from the engine state.
      //
      // Example structure of engine interaction binding:
      //
      // try {
      //   const bindingKey = api.game.getBinding ? api.game.getBinding('Pickup').key : 'E';
      //   const keyCap = rootWrapper.querySelector('[data-ui="pickup-key-cap"]') as HTMLElement | null;
      //   if (keyCap && keyCap.innerText !== bindingKey) {
      //     keyCap.innerText = bindingKey;
      //   }
      //
      //   // Dynamic auto-activation depending on proximity state
      //   const isNearItem = api.game.getActorProximity?.('pickup_item') ?? false;
      //   if (isNearItem) {
      //     rootWrapper.classList.remove("opacity-0", "scale-95");
      //     rootWrapper.classList.add("opacity-100", "scale-100");
      //   } else {
      //     rootWrapper.classList.remove("opacity-100", "scale-100");
      //     rootWrapper.classList.add("opacity-0", "scale-95");
      //   }
      // } catch (err) {
      //   console.warn("Could not synchronize pickup context prompt with core engine loop", err);
      // }
    },

    blocksWorldInput: () => false,
  };
}