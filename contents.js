/**
 * Viki Auto Skipper targets the skip button that loads on some longer ads,
 * triggering them as soon as they appear.
 * The targeted structure looks like this
 * 
 * ```htm
 * <!-- skip button in countdown -->
 * <div class="ns-wxykc-e-18 widgets-skip">
 *     <div class="ns-wxykc-e-19 preskip-button-container" data-ck-navigates="false" data-ck-tag="preskip"
 *         style="opacity: 1;">
 *         <div class="ns-wxykc-e-20 preskip-button" role="button" tabindex="0">
 *             <div class="ns-wxykc-e-21 preskip-button-text">3</div>
 *         </div>
 *     </div>
 *     <div class="ns-wxykc-e-23 skip-button-container" style="display: none; opacity: 0;">
 *         <div aria-label="Skip Ad" class="ns-wxykc-e-24 skip-button" data-ck-navigates="false" data-ck-tag="skip">
 *             <div class="ns-wxykc-e-25 skip-button-text">
 *                 <span class="ns-wxykc-e-26" dir="auto" x-code="0">Skip Ad</span>
 *             </div>
 *             <div class="ns-wxykc-e-27 skip-icon-svg">
 *                 <svg aria-hidden="true" class="ns-wxykc-e-28 skip-icon" fill="#FFFFFF" focusable="false" height="1em"
 *                     preserveAspectRatio="xMidYMid meet" viewBox="0 0 24 24" width="1em"
 *                     xmlns:xlink="http://www.w3.org/1999/xlink">
 *                     <path class="skip-icon-path" d="M16 18h2V6h-2M6 18l8.5-6L6 6v12z" fill="#FFFFFF"></path>
 *                 </svg>
 *             </div>
 *         </div>
 *     </div>
 * </div>
 * 
 * <!-- skip button visible & interactable -->
 * <div class="ns-wxykc-e-18 widgets-skip">
 *     <div class="ns-wxykc-e-19 preskip-button-container" data-ck-navigates="false" data-ck-tag="preskip"
 *         style="opacity: 0.9; visibility: hidden;">
 *         <div class="ns-wxykc-e-20 preskip-button" role="button" tabindex="0">
 *             <div class="ns-wxykc-e-21 preskip-button-text">1</div>
 *         </div>
 *     </div>
 *     <div class="ns-wxykc-e-23 skip-button-container" style="opacity: 1;">
 *         <div aria-label="Skip Ad" class="ns-wxykc-e-24 skip-button" data-ck-navigates="false" data-ck-tag="skip">
 *             <div class="ns-wxykc-e-25 skip-button-text">
 *                 <span class="ns-wxykc-e-26" dir="auto" x-code="0">Skip Ad</span>
 *             </div>
 *             <div class="ns-wxykc-e-27 skip-icon-svg">
 *                 <svg aria-hidden="true" class="ns-wxykc-e-28 skip-icon" fill="#FFFFFF" focusable="false" height="1em"
 *                     preserveAspectRatio="xMidYMid meet" viewBox="0 0 24 24" width="1em"
 *                     xmlns:xlink="http://www.w3.org/1999/xlink">
 *                     <path class="skip-icon-path" d="M16 18h2V6h-2M6 18l8.5-6L6 6v12z" fill="#FFFFFF"></path>
 *                 </svg>
 *             </div>
 *         </div>
 *     </div>
 * </div>
 * ```
 * 
 * We only want to trigger the button once it appears naturally, so we still
 * respect the ads service terms of use. Therefore, we will target the `data-ck-tag`
 * and `arial-label` that are related to skipping but also first ensure that
 * the button is visible (style opacity is not 0)before triggering it.
 * 
 */

/// utils
const extensionName = '[Viki Auto-Skipper]';
function consolelog(msg, args = []) {
    console.log(extensionName + ': ' + msg, ...args);
}

/// selectors
const TARGET_SELECTORS = [
    '[data-ck-tag="skip"]',
    '[aria-label="Skip Ad"]',
    '.skip-button',
    '.skip-button-container .skip-button'
]

/// business logic
/**
 * Checks whether the skip button element is rendered and visible.
 * Accounts for inline styles on both the button and its parent container.
 */
function isElementInteractable(el) {
    if (!el) return false;

    // offsetParent is null if the element or any ancestor has `display: none`
    if (el.offsetParent === null) return false;

    // Check computed styles on the element itself
    const style = window.getComputedStyle(el);
    if (style.display === 'none' || style.visibility === 'hidden' || style.opacity === '0') {
        return false;
    }

    // Check the parent container (.skip-button-container)
    const parentContainer = el.closest('.skip-button-container');
    if (parentContainer) {
        const parentStyle = window.getComputedStyle(parentContainer);
        if (parentStyle.display === 'none' || parentStyle.visibility === 'hidden' || parentStyle.opacity === '0') {
            return false;
        }
    }

    // if no other return has triggered so far, the element is interactable
    return true;
}

/**
 * Scans the DOM for the skip button and triggers a click if visible.
 */
function checkAndSkipAd() {
    for (const selector of TARGET_SELECTORS) {
        const skipButton = document.querySelector(selector);

        if (skipButton && isElementInteractable(skipButton)) {
            consolelog('Active skip button detected!', skipButton)

            // Perform programmatic click
            skipButton.click();

            // Send synthetic MouseEvent (in case listener checks MouseEvent properties)
            skipButton.dispatchEvent(new MouseEvent('click', {
                bubbles: true,
                cancelable: true,
                view: window
            }));

            // End skip script here as we are done
            break;
        }
    }
}

// Throttle execution so fast DOM mutations don't cause high CPU usage
let mutationDebounceTimer = null;
/**
 * Debounces DOM mutation checks to prevent high CPU usage.
 * Checks for skip button after a short delay if no other debounce is active.
 */
function handleDOMMutations() {
    if (mutationDebounceTimer) return; // timer unset so we don't proceed

    mutationDebounceTimer = setTimeout(() => {
        mutationDebounceTimer = null; // clear timer
        checkAndSkipAd();
    }, 150); // Checks 150ms after mutation settling
}

// Initialize MutationObserver listening for DOM additions and inline style attribute changes
const observer = new MutationObserver((mutations) => {
    handleDOMMutations();
});

/**
 * Initialize observer and add listener to page.
 */
function initObserver() {
    if (document.body) {
        observer.observe(document.body, {
            childList: true,
            subtree: true,
            attributes: true,
            attributeFilter: ['style', 'class', 'visibility'] // Observes when inline shifts from `display: none`
        });
        consolelog('MutationObserver attached.');

        // Check immediately in case ad is already skippable
        checkAndSkipAd();
    } else {
        window.addEventListener('DOMContentLoaded', initObserver);
    }
}

/// Script invokation
initObserver();