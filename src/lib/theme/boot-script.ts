import { DAY_END_MINUTE, DAY_START_MINUTE, THEME_STORAGE_KEY } from "./resolve";

/**
 * Inline <head> script that sets data-theme/data-variant on <html> before first paint, so the page does not flash
 * the default theme. It must stay self-contained (it runs before any bundle) and mirror resolveTheme; the test runs
 * it against resolveTheme for every rule. Unknown values or a throwing localStorage fall back to "auto".
 */
export const THEME_BOOT_SCRIPT = `(function(){var p="auto";try{var s=localStorage.getItem(${JSON.stringify(
  THEME_STORAGE_KEY,
)});if(s==="fajar"||s==="malam"||s==="arcade")p=s}catch(e){}var d=new Date(),m=d.getHours()*60+d.getMinutes(),day=m>=${DAY_START_MINUTE}&&m<=${DAY_END_MINUTE};var t=p==="auto"?(day?"fajar":"malam"):p;var v=t==="fajar"?"day":t==="malam"?"night":day?"day":"night";var h=document.documentElement;h.setAttribute("data-theme",t);h.setAttribute("data-variant",v)})();`;
