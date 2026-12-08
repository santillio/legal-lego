/** Скрипт для <head>: тема и язык из localStorage до первой отрисовки (без мигания). Обычный модуль, не "use client": иначе сервер получает ссылку, а не строку. */
export const bootScript = `try{var t=localStorage.getItem("lc-kz:theme");if(t==="light"||t==="dark")document.documentElement.dataset.theme=t;if(localStorage.getItem("lc-kz:lang")==="kk")document.documentElement.lang="kk"}catch(e){}`;
