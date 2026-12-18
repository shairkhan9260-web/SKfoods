const list = document.querySelector("#list"),
  note = document.querySelector("#note");
async function request(data) {
  const r = await fetch("/api/orders", {
    headers: {
      Authorization: "Bearer " + document.querySelector("input").value,
      "Content-Type": "application/json",
    },
    method: data ? "PATCH" : "GET",
    body: JSON.stringify(data),
  });
  if (!r.ok) throw Error((await r.json()).error);
  return r.json();
}
document.querySelector("form").onsubmit = async (e) => {
  e.preventDefault();
  list.replaceChildren();
  try {
    const orders = await request(),
      { statuses } = await (await fetch("/api/menu")).json();
    note.textContent = orders.length + " recent orders";
    for (const o of orders) {
      const a = document.createElement("article");
      function line(tag, s) {
        const l = document.createElement(tag);
        l.textContent = s;
        a.append(l);
      }
      line(
        "small",
        "#" + o._id.slice(0, 8) + " · " + new Date(o.created).toLocaleString(),
      );
      line("h3", o.name + " · $" + o.total);
      line("p", o.phone + " — " + o.address);
      for (const x of o.items)
        line("p", x.qty + " × " + [x.name, ...x.additions].join(" + "));
      const select = document.createElement("select");
      statuses.forEach((s) =>
        select.add(new Option(s, s, false, s === o.status)),
      );
      select.onchange = async () => {
        select.disabled = true;
        try {
          await request({ id: o._id, status: select.value });
          o.status = select.value;
        } catch (err) {
          select.value = o.status;
          alert(err.message);
        } finally {
          select.disabled = false;
        }
      };
      a.append(select);
      list.append(a);
    }
  } catch (err) {
    note.textContent = err.message;
  }
};
