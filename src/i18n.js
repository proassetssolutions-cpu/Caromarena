let lang = 'ar';
export const setLang = (l) => { lang = l; document.documentElement.lang = l; document.documentElement.dir = l === 'ar' ? 'rtl' : 'ltr'; };
export const L = (ar, en) => (lang === 'ar' ? ar : en);
export const tx = (o) => (o ? o[lang] : '');
export const num = (n) => Math.round(n).toLocaleString('en-US');
