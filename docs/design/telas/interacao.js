// Faz as telas interativas funcionarem ao abrir o arquivo. É só para demonstração: não leve para o projeto.
// {{ nome }} vem de renderVals(); <sc-if> mostra quando o valor é verdadeiro; <sc-for> repete a lista.
class DCLogic {
  constructor() { this.props = {}; }
  setState(u) { const n = typeof u === 'function' ? u(this.state || {}) : u; this.state = { ...this.state, ...n }; desenhar(); }
}
let desenhar = () => {};
addEventListener('DOMContentLoaded', () => {
  const alvo = document.querySelector('#tela'), modelo = document.querySelector('#modelo').content;
  const tela = new Component();
  const ler = (s, p) => { p = p.trim(); if (p === 'true') return true; if (p === 'false') return false; return p.split('.').reduce((o, k) => (o == null ? o : o[k]), s); };
  const trocar = (t, s) => t.replace(/\{\{(.*?)\}\}/g, (m, p) => ler(s, p) ?? '');
  const montar = (n, s) => {
    if (n.nodeType === 3) return [document.createTextNode(trocar(n.data, s))];
    if (n.nodeType !== 1) return [];
    const filhos = (q) => [...n.childNodes].flatMap((k) => montar(k, q));
    const valor = (a) => ler(s, n.getAttribute(a).replace(/[{}]/g, ''));
    if (n.localName === 'sc-if') return valor('value') ? filhos(s) : [];
    if (n.localName === 'sc-for') return (valor('list') || []).flatMap((it) => filhos({ ...s, [n.getAttribute('as')]: it }));
    const e = n.cloneNode(false);
    for (const a of [...n.attributes]) {
      const so = a.value.match(/^\{\{([^}]*)\}\}$/);
      if (so) {
        const v = ler(s, so[1]);
        if (typeof v === 'function') { e.removeAttribute(a.name); e.addEventListener(a.name === 'onchange' ? 'input' : a.name.slice(2), v); }
        else if (v === false && !a.name.startsWith('aria-')) e.removeAttribute(a.name);
        else e.setAttribute(a.name, v);
      } else if (a.value.includes('{{')) e.setAttribute(a.name, trocar(a.value, s));
    }
    e.append(...filhos(s));
    return [e];
  };
  desenhar = () => {
    const foco = document.activeElement, todos = () => [...alvo.querySelectorAll('button,input,textarea,select,a')], i = todos().indexOf(foco), pos = foco && foco.selectionStart;
    const v = tela.renderVals();
    alvo.replaceChildren(...[...modelo.childNodes].flatMap((k) => montar(k, v)));
    alvo.querySelectorAll('textarea[value]').forEach((t) => { t.value = t.getAttribute('value'); });
    const novo = i >= 0 && todos()[i];
    if (novo) { novo.focus(); try { novo.setSelectionRange(pos, pos); } catch {} }
  };
  desenhar();
});
