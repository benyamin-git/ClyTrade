export const LOCALE_INIT_PLACEHOLDER = '__LOCALE_INIT__'

export function localeInitScript(): string {
  return `(function(){var stored=null;try{stored=localStorage.getItem('clytrade.language')}catch(error){}var languages=[];try{languages=navigator.languages&&navigator.languages.length?navigator.languages:[navigator.language||'']}catch(error){}var fa=false,en=false;for(var i=0;i<languages.length;i+=1){var primary=String(languages[i]||'').toLowerCase().split('-')[0];if(primary==='fa')fa=true;if(primary==='en')en=true}var language=stored==='en'||stored==='fa'?stored:fa?'fa':en?'en':'en';document.documentElement.lang=language;document.documentElement.dir=language==='fa'?'rtl':'ltr'})()`
}

export function injectLocaleInit(html: string): string {
  return html.replace(LOCALE_INIT_PLACEHOLDER, localeInitScript())
}
