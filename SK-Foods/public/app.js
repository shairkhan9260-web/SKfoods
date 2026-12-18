const $ = (s) => document.querySelector(s),
  all = (s) => [...document.querySelectorAll(s)];
const film = $("video"),
  clamp = (n) => Math.min(1, Math.max(0, n));
let desired = 0;
function seek() {
  if (
    film.readyState &&
    !film.seeking &&
    Math.abs(film.currentTime - desired) > 0.022
  )
    film.currentTime = desired;
}
film.onseeked = film.onloadedmetadata = seek;
function draw() {
  const p = clamp(
    (64 - $("#track").getBoundingClientRect().top) /
      ($("#track").offsetHeight - $(".stage").offsetHeight),
  );
  const i = p < 0.11 ? 0 : p < 0.41 ? 1 : p < 0.65 ? 2 : p < 0.846 ? 3 : 4;
  desired = 5.62 * p;
  seek();
  $("#cover").style.opacity = film.readyState ? clamp(1 - (p - 0.045) * 16) : 1;
  $("#shade").style.backgroundImage =
    i === 4
      ? "linear-gradient(0deg,#070812,transparent 16%)"
      : i
        ? "linear-gradient(90deg,#070915 0%,#080913 32%,#090915fb 37%,transparent 53%),linear-gradient(0deg,#070812,transparent 14%)"
        : "";
  if (innerWidth <= 850 && i && i !== 4)
    $("#shade").style.backgroundImage =
      "linear-gradient(0deg,#070812 26%,transparent 46%),linear-gradient(90deg,#070812b0,transparent 28%)";
  all(".slide").forEach((s, n) => (s.hidden = n !== i));
  $("#temp").textContent = Math.min(230, Math.round(23 + p * 510)) + "°C";
  $("#dots").innerHTML = [0, 1, 2, 3, 4]
    .map((n) => (n === i ? "<b>●</b>" : "○"))
    .join("<br>");
  $("#label").textContent =
    "● 0" +
    (i + 1) +
    " · " +
    ["Overview", "The cut", "The smash", "The lift", "The stack"][i];
  $("#num").textContent = String(Math.round(p * 169)).padStart(3, "0");
  $("#clock").textContent =
    "00:00:0" +
    Math.floor(desired) +
    ":" +
    String(Math.floor((desired % 1) * 30)).padStart(2, "0");
  $(".ruler i").style.width = 2 + p * 98 + "%";
  const h = clamp(
    (64 - $("#sear").getBoundingClientRect().top) /
      ($("#sear").offsetHeight - $("#sear .stage").offsetHeight),
  );
  $("#heat").textContent = Math.round(20 + 210 * h) + "°C";
  $("#meter").style.height = 4 + h * 49 + "%";
  $("#sear .stage").style.backgroundImage =
    "linear-gradient(90deg,#090912db,rgba(10,8,20," +
    (0.58 - h * 0.58) +
    ")),url(img/3.webp)";
}
onscroll = onresize = draw;
draw();
$("#toggle").onclick = () => $("nav").classList.toggle("open");
$("nav").onclick = () => $("nav").classList.remove("open");
$("#close").onclick = () => $("dialog").close();
const join = (a) => a.join("");
async function init() {
  const { burgers, sizes, extras, demo } = await (
    await fetch("/api/menu")
  ).json();
  let size = 0,
    selected = new Set(),
    cart = JSON.parse(localStorage.skCart || "[]"),
    busy = false;
  const pic = (i) => '<img alt="" src="/img/' + i + '.webp">';
  const row = (a, b) => '<div class="row">' + a + "<b>$" + b + "</b></div>";
  $("#cards").innerHTML = join(
    burgers.map(
      ([name, cost, desc, tags], i) =>
        "<article>" +
        pic(i) +
        "<h3>" +
        row(name, cost) +
        "</h3><p>" +
        desc +
        "</p><small>" +
        tags.join(" &nbsp; · &nbsp; ") +
        "</small><button>+ Add to order</button></article>",
    ),
  );
  all("#cards button").forEach(
    (el, id) =>
      (el.onclick = () => add({ id, custom: false, extras: [], qty: 1 })),
  );
  $("#sizes").innerHTML = join(
    sizes.map(
      ([name, cost], i) =>
        "<button>" + pic([2, 1, 0][i]) + name + "<br>$" + cost + "</button>",
    ),
  );
  $("#extras").innerHTML = join(
    extras.map(
      ([name, cost], i) =>
        "<button>" +
        pic("e" + i) +
        name +
        "<b>" +
        (cost ? "+$" + cost : "Free") +
        "</b></button>",
    ),
  );
  all("#sizes button").forEach(
    (el, i) =>
      (el.onclick = () => {
        size = i;
        preview();
      }),
  );
  all("#extras button").forEach(
    (el, i) =>
      (el.onclick = () => {
        selected.has(i) ? selected.delete(i) : selected.add(i);
        preview();
      }),
  );
  function details({ custom, id, extras: list }) {
    let [name, cost] = (custom ? sizes : burgers)[id];
    return {
      name,
      cost: cost + list.reduce((a, i) => a + extras[i][1], 0),
      text: list.map((i) => extras[i][0]).join(" · "),
    };
  }
  function preview() {
    all("#sizes button").forEach((el, i) =>
      el.setAttribute("aria-pressed", size === i),
    );
    all("#extras button").forEach((el, i) =>
      el.setAttribute("aria-pressed", selected.has(i)),
    );
    const item = {
      id: size,
      custom: true,
      extras: [...selected].sort(),
      qty: 1,
    };
    const { name, cost, text } = details(item);
    $("#preview").innerHTML =
      pic([2, 1, 0][size]) +
      row(name, sizes[size][1]) +
      "<small>" +
      (text || "No extras") +
      "</small><h3>" +
      row("Total build", cost) +
      '</h3><br><button class="gold">Order your smash</button>';
    $("#preview button").onclick = () => add(item);
  }
  function save() {
    localStorage.skCart = JSON.stringify(cart);
    $("#bag b").textContent = cart.reduce((a, c) => a + c.qty, 0);
  }
  function change() {
    delete localStorage.skToken;
    save();
    openBag();
  }
  function add(item) {
    const same = cart.find(
      (c) =>
        c.id === item.id &&
        c.custom === item.custom &&
        String(c.extras) === String(item.extras),
    );
    if (same) same.qty = Math.min(20, same.qty + 1);
    else if (cart.length < 40) cart.push({ ...item });
    else return alert("Maximum 40 different items per order.");
    change();
  }
  function openBag() {
    $("#msg").textContent = demo ? "Demo mode · Saved locally only" : "";
    $("form").hidden = !cart.length;
    let total = 0;
    $("#rows").innerHTML =
      join(
        cart.map((c, i) => {
          const { name, cost, text } = details(c);
          total += cost * c.qty;
          return (
            '<div class="item">' +
            row(name, cost * c.qty) +
            "<small>" +
            text +
            '</small><button data-n="' +
            i +
            '">−</button> ' +
            c.qty +
            ' <button data-n="' +
            i +
            '">+</button></div>'
          );
        }),
      ) || "<p>Your bag is empty.</p>";
    all(".item button").forEach(
      (el) =>
        (el.onclick = () => {
          if (busy) return;
          const c = cart[el.dataset.n];
          c.qty = Math.min(20, c.qty + (el.textContent === "+" ? 1 : -1));
          cart = cart.filter((c) => c.qty);
          change();
        }),
    );
    $("#submit").textContent = "Place order · $" + total;
    $("dialog").showModal();
  }
  $("#bag").onclick = openBag;
  $("form").onsubmit = async (e) => {
    e.preventDefault();
    if (busy) return;
    busy = true;
    $("#submit").disabled = true;
    try {
      localStorage.skToken ||= Array.from(
        crypto.getRandomValues(new Uint8Array(18)),
        (v) => v.toString(16).padStart(2, "0"),
      ).join("");
      const res = await fetch("/api/orders", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ...Object.fromEntries(new FormData(e.target)),
          items: cart,
          token: localStorage.skToken,
        }),
      });
      const result = await res.json();
      if (!res.ok) throw Error(result.error);
      cart = [];
      save();
      delete localStorage.skToken;
      e.target.reset();
      e.target.hidden = true;
      $("#rows").innerHTML = "<h3>Order received</h3>";
      $("#msg").textContent =
        (demo ? "Demo " : "") +
        "#" +
        result.number +
        " · $" +
        result.total +
        " due on delivery.";
    } catch (err) {
      $("#msg").textContent = err.message;
    } finally {
      busy = false;
      $("#submit").disabled = false;
    }
  };
  preview();
  save();
}
init().catch(
  () => ($("#cards").textContent = "Menu unavailable. Refresh to retry."),
);





document.getElementById("toggle").onclick = function () {
  document.getElementById("line").scrollIntoView({
      behavior: "smooth",
      block: "start"
  });
};