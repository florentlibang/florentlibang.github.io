"use strict";
const toggle = document.querySelector(".menu-toggle");
const menu = document.getElementById("navigation");
function closeMenu() {
  if (!toggle || !menu) return;
  menu.classList.remove("is-open");
  toggle.setAttribute("aria-expanded", "false");
  toggle.setAttribute("aria-label", "Ouvrir le menu");
}
if (toggle && menu) {
  toggle.addEventListener("click", () => {
    const open = toggle.getAttribute("aria-expanded") !== "true";
    menu.classList.toggle("is-open", open);
    toggle.setAttribute("aria-expanded", String(open));
    toggle.setAttribute("aria-label", open ? "Fermer le menu" : "Ouvrir le menu");
  });
  menu.querySelectorAll("a").forEach(link => link.addEventListener("click", closeMenu));
  document.addEventListener("keydown", event => { if (event.key === "Escape") closeMenu(); });
  document.addEventListener("click", event => {
    if (!menu.contains(event.target) && !toggle.contains(event.target)) closeMenu();
  });
}
const filters = Array.from(document.querySelectorAll(".filter"));
const cards = Array.from(document.querySelectorAll(".project-card"));
filters.forEach(button => button.addEventListener("click", () => {
  const category = button.dataset.filter;
  filters.forEach(item => {
    const selected = item === button;
    item.classList.toggle("is-active", selected);
    item.setAttribute("aria-pressed", String(selected));
  });
  cards.forEach(card => { card.hidden = category !== "all" && card.dataset.category !== category; });
}));

/* Agrandissement accessible des captures authentiques */
const proofDialog=document.getElementById("proof-dialog");
const proofImage=document.getElementById("proof-dialog-image");
const proofTitle=document.getElementById("proof-dialog-title");
const proofOriginal=document.getElementById("proof-dialog-original");
if(proofDialog&&proofImage&&proofTitle&&proofOriginal){
  document.querySelectorAll(".project-proof").forEach(button=>button.addEventListener("click",()=>{
    const src=button.dataset.proof;
    const title=button.dataset.title;
    if(!src || !title) return;
    proofImage.src=src;
    proofImage.alt="Captures d’écran réelles : "+title;
    proofTitle.textContent=title+" — preuves visuelles";
    proofOriginal.href=src;
    if(typeof proofDialog.showModal==="function") proofDialog.showModal();
    else window.open(src,"_blank","noopener,noreferrer");
  }));
  const closeButton=proofDialog.querySelector(".proof-dialog-close");
  if(closeButton)closeButton.addEventListener("click",()=>proofDialog.close());
  proofDialog.addEventListener("click",event=>{if(event.target===proofDialog)proofDialog.close()});
  proofDialog.addEventListener("close",()=>{proofImage.removeAttribute("src")});
}

/* Corriger l'état du menu lorsque la tablette tourne en paysage ou
   lorsque l'utilisateur repasse en largeur ordinateur. */
const desktopNav = window.matchMedia("(min-width: 1101px)");
function synchronizeNavigation(){ if(desktopNav.matches) closeMenu(); }
if(typeof desktopNav.addEventListener==="function"){
  desktopNav.addEventListener("change",synchronizeNavigation);
}else if(typeof desktopNav.addListener==="function"){
  desktopNav.addListener(synchronizeNavigation);
}
