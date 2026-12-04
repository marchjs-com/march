// Accessibility settings UI: AccessibilityPanel (src/components/app/accessibility-panel/) and the two older
// names built on it: <AccessibilitySettings> (the panel inline, without its preview card) and openAccessibilityPanel()
// (the panel in a Dialog). Lazy on purpose: load it with lazy(() => import("march/managers/accessibility/ui")).
import { messages } from "../../core/i18n.ts";
import tr from "./tr.ts";

messages("tr", tr);

export { AccessibilityPanel, AccessibilitySettings, openAccessibilityPanel, accessibilityIcon } from "../../components/app/accessibility-panel/index.ts";
export type { AccessibilityPanelProps, AccessibilityPanelLabels, AccessibilityPart, AccessibilitySection } from "../../components/app/accessibility-panel/index.ts";
