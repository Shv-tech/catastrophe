// Landing page wiring. The real work happens in catastrophe.js.

for (const el of document.querySelectorAll("[data-launch]")) {
  el.addEventListener("click", (e) => {
    e.preventDefault();
    if (!window.catastrophe) return;
    window.catastrophe.launch(el.getAttribute("data-launch"));
  });
}

const toast = document.querySelector(".toast");
let toastTimer = 0;
function say(text) {
  toast.textContent = text;
  toast.classList.add("on");
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => toast.classList.remove("on"), 2600);
}

// Bookmarklet links are for dragging. A plain click explains that instead.
for (const link of document.querySelectorAll(".bookmarklet")) {
  link.addEventListener("click", (e) => {
    e.preventDefault();
    link.classList.remove("wiggle");
    void link.offsetWidth;
    link.classList.add("wiggle");
    say("Drag me to your bookmarks bar, then click me on any website.");
  });
}
