/**
 * Viki Auto Skipper targets the skip button that loads on video ads,
 * triggering them as soon as they appear and become interactable.
 */

/// Utils & Logging
const extensionName = '[Viki Auto-Skipper]';
function consolelog(msg, ...args) {
    console.log(extensionName + ': ' + msg, ...args);
}

/// Target Selectors
const TARGET_SELECTORS = [
    '[data-ck-tag="skip"]',
    '[aria-label="Skip Ad"]',
    'div[aria-label="Skip Ad"]',
    '.skip-button',
    '.skip-button-container .skip-button',
    '.widgets-skip .skip-button'
];

/**
 * Checks whether the skip button element is rendered and visible.
 * Accounts for inline styles, bounding box dimensions, and parent container state.
 */
function isElementInteractable(el) {
    if (!el) return false;

    // Check bounding rect (handles elements with display:none or 0 size)
    const rect = el.getBoundingClientRect();
    if (rect.width === 0 && rect.height === 0) {
        return false;
    }

    // Check computed styles on the element
    const style = window.getComputedStyle(el);
    if (style.display === 'none' || style.visibility === 'hidden' || style.opacity === '0') {
        return false;
    }

    // Check parent container (.skip-button-container or similar wrapper)
    const parentContainer = el.closest('.skip-button-container, .widgets-skip');
    if (parentContainer) {
        const parentStyle = window.getComputedStyle(parentContainer);
        if (parentStyle.display === 'none' || parentStyle.visibility === 'hidden' || parentStyle.opacity === '0') {
            return false;
        }
    }

    return true;
}

/**
 * Dispatches a complete sequence of pointer and mouse events.
 * <div> elements in custom ad players (React, VideoJS, OMSDK) often listen for 
 * pointerdown/mousedown rather than just standard click().
 */
function triggerClick(el) {
    const eventOptions = {
        bubbles: true,
        cancelable: true,
        view: window,
        buttons: 1
    };

    // Standard click
    el.click();

    // Event sequence for interactive non-button <div> elements
    ['pointerdown', 'mousedown', 'pointerup', 'mouseup', 'click'].forEach(eventType => {
        try {
            el.dispatchEvent(new MouseEvent(eventType, eventOptions));
        } catch (e) {
            // Ignore cross-origin frame event dispatch errors
        }
    });
}

/**
 * Scans a given document or shadow root for the skip button.
 */
function scanDocumentForSkipButton(doc) {
    for (const selector of TARGET_SELECTORS) {
        const candidate = doc.querySelector(selector);
        if (candidate) {
            if (isElementInteractable(candidate)) {
                return candidate;
            } else {
                consolelog(`Candidate found for selector "${selector}", but it is not interactable yet (hidden/counting down).`);
            }
        }
    }

    // Fallback: Check accessible iframes if running in main frame
    const iframes = doc.querySelectorAll('iframe');
    for (const iframe of iframes) {
        try {
            const iframeDoc = iframe.contentDocument || iframe.contentWindow?.document;
            if (iframeDoc) {
                const buttonInFrame = scanDocumentForSkipButton(iframeDoc);
                if (buttonInFrame) return buttonInFrame;
            }
        } catch (e) {
            // Cross-origin iframe security restriction
        }
    }

    return null;
}

/**
 * Main execution: scans the DOM and triggers skip if found.
 */
function checkAndSkipAd() {
    const skipButton = scanDocumentForSkipButton(document);

    if (skipButton) {
        consolelog('Active skip button detected and interactable! Triggering click sequence...', skipButton);
        triggerClick(skipButton);
    }
}

// Debouncing DOM mutations
let mutationDebounceTimer = null;
function handleDOMMutations() {
    if (mutationDebounceTimer) return;

    mutationDebounceTimer = setTimeout(() => {
        mutationDebounceTimer = null;
        checkAndSkipAd();
    }, 100);
}

// Initialize MutationObserver
const observer = new MutationObserver(() => {
    handleDOMMutations();
});

function initObserver() {
    if (document.body) {
        // Observe subtree without overly strict attributeFilter
        observer.observe(document.body, {
            childList: true,
            subtree: true,
            attributes: true
        });
        consolelog('MutationObserver attached to frame:', window.location.href);

        // Run immediate check
        checkAndSkipAd();

        // Backup polling timer (every 500ms) to catch state shifts missed by mutation events
        setInterval(checkAndSkipAd, 500);
    } else {
        window.addEventListener('DOMContentLoaded', initObserver);
    }
}

// Execute
initObserver();