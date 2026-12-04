// The benchmark's tasks: everyday UI work, the same words for every framework. Each task has
//   prompt   what to build, including the contract the checker relies on (visible texts, labels, data-testid);
//            nothing in it names a framework or an API
//   setup(t) runs in the page before the app starts (network mocks, storage); optional
//   check(t) runs in the page after the app started; throws with a readable message on the first failure
// setup and check are stringified into the page: they may use only `t` (lib/page-helpers.js) and browser globals.
// Every check passes against each framework's reference answer (reference/<framework>/<id>.*; test/eval.test.js).

export const TASKS = [
  // ── state and events ─────────────────────────────────────────────────────────────────────────────────────
  {
    id: "counter", title: "Counter", category: "state",
    prompt: `A counter that starts at 0. Show the value in an element with data-testid="count" (just the number).
Three buttons: "Increment" adds 1, "Decrement" subtracts 1 but never goes below 0, "Reset" sets it back to 0.
"Decrement" is disabled while the value is 0.`,
    async check(t) {
      await t.equal(() => t.testText("count"), "0", "count starts at 0");
      t.ok(t.disabled(t.button("Decrement")), "Decrement is disabled at 0");
      t.click(t.button("Increment"), "Increment"); t.click(t.button("Increment"), "Increment"); t.click(t.button("Increment"), "Increment");
      await t.equal(() => t.testText("count"), "3", "three increments give 3");
      await t.until(() => !t.disabled(t.button("Decrement")), "Decrement is enabled above 0");
      t.click(t.button("Decrement"), "Decrement");
      await t.equal(() => t.testText("count"), "2", "decrement gives 2");
      t.click(t.button("Reset"), "Reset");
      await t.equal(() => t.testText("count"), "0", "reset gives 0");
      await t.until(() => t.disabled(t.button("Decrement")), "Decrement is disabled again at 0");
    },
  },
  {
    id: "toggle-details", title: "Show / hide details", category: "state",
    prompt: `A button "Show details". Clicking it shows a paragraph with data-testid="details" containing
"March is the month spring begins." and the button's text becomes "Hide details". Clicking again hides the paragraph
(it is removed or hidden) and the text goes back to "Show details". The button has aria-expanded reflecting the state.`,
    async check(t) {
      await t.until(() => t.button("Show details"), "a Show details button");
      t.ok(!t.visible(t.testid("details")), "details are hidden at first");
      t.ok(t.button("Show details").getAttribute("aria-expanded") === "false", "aria-expanded is false at first");
      t.click(t.button("Show details"));
      await t.until(() => t.visible(t.testid("details")), "details show after a click");
      t.ok(t.testText("details").includes("March is the month spring begins."), "details text");
      const b = await t.until(() => t.button("Hide details"), "button text becomes Hide details");
      t.ok(b.getAttribute("aria-expanded") === "true", "aria-expanded is true when open");
      t.click(b);
      await t.gone(() => t.testid("details"), "details hide after the second click");
      await t.until(() => t.button("Show details"), "button text goes back to Show details");
    },
  },
  {
    id: "greeting", title: "Live greeting", category: "state",
    prompt: `A text field labelled "Name" and an element with data-testid="greeting". The greeting reads
"Hello, <name>!" with the trimmed name as the user types, and "Hello, stranger!" while the trimmed name is empty.`,
    async check(t) {
      await t.equal(() => t.testText("greeting"), "Hello, stranger!", "empty name greets a stranger");
      t.type(t.field("Name"), "Ada", { what: "Name field" });
      await t.equal(() => t.testText("greeting"), "Hello, Ada!", "greets the typed name");
      t.type(t.field("Name"), "  Grace  ");
      await t.equal(() => t.testText("greeting"), "Hello, Grace!", "trims the name");
      t.type(t.field("Name"), "   ");
      await t.equal(() => t.testText("greeting"), "Hello, stranger!", "only spaces count as empty");
    },
  },
  {
    id: "char-counter", title: "Character limit", category: "forms",
    prompt: `A textarea labelled "Message" with a limit of 20 characters (the user may type past it).
data-testid="remaining" shows how many characters are left (20 minus the length; negative when over).
A "Send" button is disabled while the message is empty (after trimming) or longer than 20 characters.
When over the limit, the remaining element has the attribute data-over="true" (otherwise data-over="false").`,
    async check(t) {
      await t.equal(() => t.testText("remaining"), "20", "20 left at first");
      t.ok(t.disabled(t.button("Send")), "Send is disabled while empty");
      t.type(t.field("Message"), "hello", { what: "Message field" });
      await t.equal(() => t.testText("remaining"), "15", "15 left after 5 characters");
      await t.until(() => !t.disabled(t.button("Send")), "Send is enabled with a message");
      t.ok(t.testid("remaining").getAttribute("data-over") === "false", "data-over is false under the limit");
      t.type(t.field("Message"), "x".repeat(23));
      await t.equal(() => t.testText("remaining"), "-3", "-3 left at 23 characters");
      await t.until(() => t.disabled(t.button("Send")), "Send is disabled over the limit");
      await t.until(() => t.testid("remaining").getAttribute("data-over") === "true", "data-over is true over the limit");
    },
  },
  {
    id: "temperature", title: "Two-way converter", category: "state",
    prompt: `Two number fields labelled "Celsius" and "Fahrenheit". Typing in one updates the other
(F = C × 9/5 + 32), rounded to one decimal and shown without a trailing ".0" (e.g. 100 → 212, 37.5 → 99.5, 50 F → 10 C).
While a field is empty or not a number, the other field is left as it was.`,
    async check(t) {
      const c = await t.until(() => t.field("Celsius"), "a Celsius field");
      const f = await t.until(() => t.field("Fahrenheit"), "a Fahrenheit field");
      t.type(c, "100");
      await t.equal(() => t.field("Fahrenheit").value, "212", "100 C is 212 F");
      t.type(t.field("Celsius"), "37.5");
      await t.equal(() => t.field("Fahrenheit").value, "99.5", "37.5 C is 99.5 F");
      t.type(t.field("Fahrenheit"), "50");
      await t.equal(() => t.field("Celsius").value, "10", "50 F is 10 C");
      t.type(t.field("Fahrenheit"), "");
      await t.sleep(100);
      t.ok(t.field("Celsius").value === "10", "an empty field leaves the other as it was");
      void f;
    },
  },
  {
    id: "stopwatch", title: "Stopwatch", category: "timers",
    prompt: `A stopwatch. data-testid="time" shows the elapsed seconds with one decimal ("0.0", "1.3"…), updated at least
every 100 ms while running. Buttons: "Start" (starts or resumes), "Stop" (pauses), "Reset" (stops and sets 0.0).
Measure elapsed time from the clock, not by counting ticks.`,
    async check(t) {
      await t.equal(() => t.testText("time"), "0.0", "starts at 0.0");
      t.click(t.button("Start"), "Start");
      await t.until(() => parseFloat(t.testText("time")) >= 0.5, "time runs after Start", 2000);
      t.click(t.button("Stop"), "Stop");
      await t.sleep(150);
      const a = t.testText("time");
      await t.sleep(400);
      t.ok(t.testText("time") === a, `time stops after Stop (was ${a}, now ${t.testText("time")})`);
      t.ok(/^\d+\.\d$/.test(a), `one decimal (${a})`);
      t.click(t.button("Start"), "Start");
      await t.until(() => parseFloat(t.testText("time")) >= parseFloat(a) + 0.3, "resumes from where it stopped");
      t.click(t.button("Reset"), "Reset");
      await t.equal(() => t.testText("time"), "0.0", "reset gives 0.0");
      await t.sleep(300);
      t.ok(t.testText("time") === "0.0", "reset also stops it");
    },
  },
  // ── lists ────────────────────────────────────────────────────────────────────────────────────────────────
  {
    id: "todo", title: "Todo list", category: "lists",
    prompt: `A todo list. A form with a text field labelled "New todo" and a submit button "Add" (pressing Enter in the field
adds too). Blank input (after trimming) adds nothing; after adding, the field is cleared.
Todos are list items inside a list with data-testid="todos". Each item has a checkbox whose accessible name is the
todo's text (checked = done) and a button with aria-label "Delete <text>".
data-testid="left" shows "<n> left" counting the todos not done.`,
    async check(t) {
      await t.equal(() => t.testText("left"), "0 left", "0 left at first");
      t.type(t.field("New todo"), "Buy milk", { what: "New todo field" }); t.click(t.button("Add"), "Add");
      await t.until(() => t.checkbox("Buy milk"), "Buy milk was added");
      await t.equal(() => t.field("New todo").value, "", "the field is cleared");
      t.type(t.field("New todo"), "Walk dog"); t.key("Enter", t.field("New todo"));
      await t.until(() => t.checkbox("Walk dog"), "Enter adds Walk dog");
      t.type(t.field("New todo"), "   "); t.click(t.button("Add"));
      await t.sleep(100);
      await t.equal(() => t.qa('[data-testid="todos"] li, [data-testid="todos"] [role=listitem]').length, 2, "blank adds nothing (2 items)");
      await t.equal(() => t.testText("left"), "2 left", "2 left");
      t.click(t.checkbox("Buy milk"));
      await t.equal(() => t.testText("left"), "1 left", "1 left after checking one");
      t.ok(t.checked(t.checkbox("Buy milk")), "the checkbox stays checked");
      t.click(t.button("Delete Walk dog"), "Delete Walk dog");
      await t.gone(() => t.checkbox("Walk dog"), "Walk dog was deleted");
      await t.equal(() => t.testText("left"), "0 left", "0 left");
    },
  },
  {
    id: "filter-list", title: "Filtered list", category: "lists",
    prompt: `A search field labelled "Search" above a list (data-testid="results") of these fruits, one list item each, in this
order: Apple, Apricot, Banana, Blackberry, Blueberry, Cherry, Grape, Lemon, Mango, Orange, Peach, Pear.
Typing filters the list to fruits whose name contains the text, case-insensitively, keeping the order. When nothing
matches, the list is empty and a message "No matches" is shown instead.`,
    async check(t) {
      const items = () => t.qa('[data-testid="results"] li, [data-testid="results"] [role=listitem]').map((e) => t.norm(e.textContent));
      await t.equal(() => items().length, 12, "12 fruits at first");
      t.type(t.field("Search"), "ap", { what: "Search field" });
      await t.equal(() => items().join(","), "Apple,Apricot,Grape", "'ap' matches Apple, Apricot, Grape");
      t.type(t.field("Search"), "BERRY");
      await t.equal(() => items().join(","), "Blackberry,Blueberry", "case-insensitive");
      t.type(t.field("Search"), "kiwi");
      await t.until(() => t.sees("No matches"), "No matches shows");
      t.ok(items().length === 0, "no items when nothing matches");
      t.type(t.field("Search"), "");
      await t.equal(() => items().length, 12, "clearing shows all again");
      t.ok(!t.sees("No matches"), "the message goes away");
    },
  },
  {
    id: "sortable-table", title: "Sortable table", category: "lists",
    prompt: `A table of people with columns Name and Age; rows in this order: Ada 36, Linus 28, Grace 45, Alan 41, Margaret 33.
Each column header contains a button ("Name", "Age"). Clicking a column's button sorts by it ascending; clicking the
same one again sorts descending; clicking the other column sorts by that one ascending. The header cell (th) of the
sorted column has aria-sort="ascending" or "descending"; the others have none or aria-sort="none".`,
    async check(t) {
      const names = () => t.qa("tbody tr").map((r) => t.norm(r.querySelector("td, th")?.textContent));
      await t.equal(() => names().join(","), "Ada,Linus,Grace,Alan,Margaret", "initial order");
      t.click(t.button("Age"), "Age header button");
      await t.equal(() => names().join(","), "Linus,Margaret,Ada,Alan,Grace", "age ascending");
      t.ok(t.button("Age").closest("th")?.getAttribute("aria-sort") === "ascending", "aria-sort ascending on Age");
      t.click(t.button("Age"));
      await t.equal(() => names().join(","), "Grace,Alan,Ada,Margaret,Linus", "age descending");
      t.ok(t.button("Age").closest("th")?.getAttribute("aria-sort") === "descending", "aria-sort descending on Age");
      t.click(t.button("Name"), "Name header button");
      await t.equal(() => names().join(","), "Ada,Alan,Grace,Linus,Margaret", "name ascending");
      const age = t.button("Age").closest("th")?.getAttribute("aria-sort");
      t.ok(!age || age === "none", "Age is no longer marked sorted");
    },
  },
  {
    id: "big-list", title: "1,000 rows", category: "lists",
    prompt: `A list (data-testid="rows") of 1000 list items "Row 1" … "Row 1000". Buttons: "Reverse" reverses the order,
"Remove even" removes the rows whose number is even, "Restore" brings back all 1000 in the original order.
data-testid="total" shows the number of rows.`,
    async check(t) {
      const rows = () => t.qa('[data-testid="rows"] li, [data-testid="rows"] [role=listitem]');
      await t.equal(() => rows().length, 1000, "1000 rows");
      await t.equal(() => t.testText("total"), "1000", "total 1000");
      t.ok(t.norm(rows()[0].textContent) === "Row 1", "first is Row 1");
      const t0 = performance.now();
      t.click(t.button("Reverse"), "Reverse");
      await t.equal(() => t.norm(rows()[0]?.textContent), "Row 1000", "reversed: first is Row 1000");
      t.click(t.button("Remove even"), "Remove even");
      await t.equal(() => rows().length, 500, "500 rows after removing even");
      t.ok(t.norm(rows()[0].textContent) === "Row 999", "order kept: first is Row 999");
      await t.equal(() => t.testText("total"), "500", "total 500");
      t.click(t.button("Restore"), "Restore");
      await t.equal(() => rows().length, 1000, "1000 rows after restore");
      t.ok(t.norm(rows()[0].textContent) === "Row 1" && t.norm(rows()[999].textContent) === "Row 1000", "original order after restore");
      t.ok(performance.now() - t0 < 2000, "the updates take under 2 s together");
    },
  },
  {
    id: "inline-edit", title: "Inline edit", category: "lists",
    prompt: `A list (data-testid="people") with three items: Ada, Grace, Linus. Each item shows the name and a button with
aria-label "Edit <name>". Editing replaces the name with a text field labelled "Edit name" holding the name, focused.
Enter saves the trimmed value (an empty value keeps the old name), Escape cancels; both leave edit mode.
Only one item is edited at a time.`,
    async check(t) {
      const names = () => t.qa('[data-testid="people"] li, [data-testid="people"] [role=listitem]').map((e) => t.norm(e.textContent));
      await t.until(() => names().length === 3, "three people");
      t.click(t.button("Edit Grace"), "Edit Grace");
      const f = await t.until(() => t.field("Edit name"), "an Edit name field appears");
      t.ok(f.value === "Grace", "the field holds the name");
      await t.until(() => t.focused() === t.field("Edit name"), "the field is focused");
      t.type(f, "  Grace Hopper "); t.key("Enter", f);
      await t.until(() => names().some((n) => n.startsWith("Grace Hopper")), "Enter saves the new name");
      t.ok(!t.field("Edit name"), "edit mode ends after Enter");
      t.click(t.button("Edit Ada"), "Edit Ada");
      const g = await t.until(() => t.field("Edit name"), "editing Ada");
      t.type(g, "Nobody"); t.key("Escape", g);
      await t.until(() => !t.field("Edit name"), "Escape ends edit mode");
      t.ok(names().some((n) => n.startsWith("Ada")) && !names().some((n) => n.includes("Nobody")), "Escape keeps the old name");
      t.click(t.button("Edit Linus"));
      const h = await t.until(() => t.field("Edit name"), "editing Linus");
      t.type(h, "   "); t.key("Enter", h);
      await t.until(() => !t.field("Edit name"), "Enter with an empty value ends edit mode");
      t.ok(names().some((n) => n.startsWith("Linus")), "an empty value keeps the old name");
    },
  },
  {
    id: "undo-redo", title: "Undo and redo", category: "state",
    prompt: `A palette builder. Buttons "Add red", "Add green", "Add blue" append that colour name to a list (data-testid="colors",
one list item per colour, text "red" / "green" / "blue"). "Undo" reverts the last change, "Redo" re-applies an undone
change; a new change after undo clears the redo history. "Undo" is disabled when there is nothing to undo, "Redo"
when there is nothing to redo.`,
    async check(t) {
      const list = () => t.qa('[data-testid="colors"] li, [data-testid="colors"] [role=listitem]').map((e) => t.norm(e.textContent)).join(",");
      await t.until(() => t.disabled(t.button("Undo")) && t.disabled(t.button("Redo")), "Undo and Redo are disabled at first");
      t.click(t.button("Add red"), "Add red"); t.click(t.button("Add green"), "Add green"); t.click(t.button("Add blue"), "Add blue");
      await t.equal(list, "red,green,blue", "three colours");
      t.click(t.button("Undo")); t.click(t.button("Undo"));
      await t.equal(list, "red", "two undos leave red");
      await t.until(() => !t.disabled(t.button("Redo")), "Redo is enabled after undo");
      t.click(t.button("Redo"));
      await t.equal(list, "red,green", "redo brings back green");
      t.click(t.button("Add red"));
      await t.equal(list, "red,green,red", "a new change");
      await t.until(() => t.disabled(t.button("Redo")), "a new change clears redo");
      t.click(t.button("Undo")); t.click(t.button("Undo")); t.click(t.button("Undo"));
      await t.equal(list, "", "undo back to empty");
      await t.until(() => t.disabled(t.button("Undo")), "Undo is disabled at the start of history");
    },
  },
  // ── forms ────────────────────────────────────────────────────────────────────────────────────────────────
  {
    id: "login-form", title: "Sign-in form", category: "forms",
    setup(t) {
      t.mock({ "POST /api/login": (req) => (req.body?.password === "correct-horse" ? { status: 200, delay: 200, body: { name: "Ada" } } : { status: 401, delay: 200, body: { error: "bad" } }) });
    },
    prompt: `A sign-in form: fields labelled "Email" and "Password" (type password) and a submit button "Sign in".
On submit, validate first: an email without "@" shows "Enter a valid email"; a password shorter than 8 characters
shows "Password must be at least 8 characters". Invalid fields get aria-invalid="true". Nothing is sent while invalid.
When valid, POST JSON { email, password } to /api/login. While the request runs the button is disabled.
Response 200 → show "Welcome back, <name>!" (the JSON body has "name"). Any other status → show
"Wrong email or password" in an element with role="alert".`,
    async check(t) {
      t.click(t.button("Sign in"), "Sign in");
      await t.until(() => t.sees("Enter a valid email"), "an empty email shows Enter a valid email");
      t.ok(t.sees("Password must be at least 8 characters"), "a short password shows its message");
      t.ok(t.field("Email").getAttribute("aria-invalid") === "true", "Email is aria-invalid");
      t.ok(t.field("Password").getAttribute("aria-invalid") === "true", "Password is aria-invalid");
      t.ok(t.calls.length === 0, "nothing is sent while invalid");
      t.type(t.field("Email"), "ada@example.com"); t.type(t.field("Password"), "wrong-pass");
      t.click(t.button("Sign in"));
      await t.until(() => t.calls.length === 1, "a valid form is sent");
      t.ok(t.calls[0].body?.email === "ada@example.com" && t.calls[0].body?.password === "wrong-pass", "JSON body with email and password");
      await t.until(() => t.disabled(t.button("Sign in")), "the button is disabled while sending", 150);
      await t.until(() => t.role("[role=alert]") && t.text(t.role("[role=alert]")).includes("Wrong email or password"), "a 401 shows Wrong email or password in an alert");
      t.ok(t.field("Email").getAttribute("aria-invalid") !== "true", "Email is no longer invalid");
      t.type(t.field("Password"), "correct-horse");
      t.click(t.button("Sign in"));
      await t.until(() => t.sees("Welcome back, Ada!"), "a 200 shows Welcome back, Ada!");
    },
  },
  {
    id: "signup-wizard", title: "Three-step wizard", category: "forms",
    prompt: `A three-step sign-up. Step 1: a field labelled "Name" and a button "Next" (does nothing while the trimmed name is
empty). Step 2: a field labelled "Email" with buttons "Back" and "Next" (Next needs an email containing "@").
Step 3: data-testid="summary" shows "Name: <name>, Email: <email>" with buttons "Back" and "Submit". After Submit
only the text "All done" is shown. Going back keeps what was typed. data-testid="step" shows "Step <n> of 3"
(it disappears after Submit).`,
    async check(t) {
      await t.equal(() => t.testText("step"), "Step 1 of 3", "Step 1 of 3");
      t.click(t.button("Next"));
      await t.sleep(100);
      t.ok(t.testText("step") === "Step 1 of 3", "Next does nothing without a name");
      t.type(t.field("Name"), "Ada"); t.click(t.button("Next"));
      await t.equal(() => t.testText("step"), "Step 2 of 3", "Step 2 after a name");
      t.type(t.field("Email"), "nope"); t.click(t.button("Next"));
      await t.sleep(100);
      t.ok(t.testText("step") === "Step 2 of 3", "Next needs an @ in the email");
      t.click(t.button("Back"));
      await t.until(() => t.field("Name")?.value === "Ada", "Back keeps the name");
      t.click(t.button("Next"));
      await t.until(() => t.field("Email"), "the email step again");
      await t.equal(() => t.field("Email").value, "nope", "the email is kept too");
      t.type(t.field("Email"), "ada@example.com"); t.click(t.button("Next"));
      await t.equal(() => t.testText("summary"), "Name: Ada, Email: ada@example.com", "the summary");
      t.click(t.button("Submit"));
      await t.until(() => t.sees("All done"), "All done after Submit");
      t.ok(!t.visible(t.testid("step")), "the step counter is gone");
    },
  },
  {
    id: "dependent-selects", title: "Country and city", category: "forms",
    prompt: `Two selects. "Country" (label) with options "Choose a country" (empty value, selected at first), "Türkiye",
"Germany". "City" (label) with "Choose a city" (empty value) plus the cities of the chosen country: Türkiye →
İstanbul, Ankara, İzmir; Germany → Berlin, Hamburg, Munich. City is disabled until a country is chosen; changing the
country resets the city to "Choose a city". data-testid="choice" shows "<city>, <country>" once both are chosen, and
is empty otherwise.`,
    async check(t) {
      const city = () => t.field("City");
      await t.until(() => t.field("Country") && city(), "Country and City selects");
      t.ok(t.disabled(city()), "City is disabled at first");
      t.select(t.field("Country"), "Türkiye", "Country");
      await t.until(() => !t.disabled(city()), "City is enabled after a country");
      await t.equal(() => [...city().options].map((o) => t.norm(o.textContent)).slice(1).join(","), "İstanbul,Ankara,İzmir", "the Turkish cities");
      t.select(city(), "Ankara", "City");
      await t.equal(() => t.testText("choice"), "Ankara, Türkiye", "the choice");
      t.select(t.field("Country"), "Germany", "Country");
      await t.equal(() => [...city().options].map((o) => t.norm(o.textContent)).slice(1).join(","), "Berlin,Hamburg,Munich", "the German cities");
      await t.equal(() => city().value, "", "the city resets");
      await t.equal(() => t.testText("choice"), "", "no choice until a city is chosen");
      t.select(city(), "Munich", "City");
      await t.equal(() => t.testText("choice"), "Munich, Germany", "the new choice");
    },
  },
  {
    id: "price-calculator", title: "Price calculator", category: "forms",
    prompt: `Fields: "Quantity" (number, starts at 1), "Unit price" (number, starts at 10) and a select "Discount" with options
"None" (0 %), "10%" and "20%". data-testid="total" shows quantity × unit price minus the discount, formatted as
"$" + the amount with two decimals and comma thousands separators (e.g. "$1,234.50"). An empty or negative quantity
or price counts as 0.`,
    async check(t) {
      await t.equal(() => t.testText("total"), "$10.00", "1 × 10 = $10.00");
      t.type(t.field("Quantity"), "3");
      await t.equal(() => t.testText("total"), "$30.00", "3 × 10");
      t.select(t.field("Discount"), "10%", "Discount");
      await t.equal(() => t.testText("total"), "$27.00", "10 % off");
      t.type(t.field("Unit price"), "1234.5"); t.type(t.field("Quantity"), "2");
      t.select(t.field("Discount"), "20%", "Discount");
      await t.equal(() => t.testText("total"), "$1,975.20", "2 × 1234.5 − 20 %");
      t.type(t.field("Quantity"), "");
      await t.equal(() => t.testText("total"), "$0.00", "an empty quantity counts as 0");
      t.type(t.field("Quantity"), "-4");
      await t.equal(() => t.testText("total"), "$0.00", "a negative quantity counts as 0");
    },
  },
  {
    id: "star-rating", title: "Star rating", category: "a11y",
    prompt: `A rating control labelled "Rating": a radio group (role radiogroup with that name, or a fieldset with legend
"Rating") of five radios named "1 star", "2 stars", "3 stars", "4 stars", "5 stars". Nothing is chosen at first.
data-testid="rating-text" shows "<n> of 5" for the chosen value, or "Not rated". Native radios or role="radio"
elements are both fine; with role="radio", arrow keys move the choice like native radios.`,
    async check(t) {
      await t.equal(() => t.testText("rating-text"), "Not rated", "Not rated at first");
      t.ok(t.all("radio").length === 5, `five radios (found ${t.all("radio").length})`);
      t.ok(!t.all("radio").some((r) => t.checked(r)), "none chosen at first");
      t.click(t.radio("3 stars"), "3 stars");
      await t.equal(() => t.testText("rating-text"), "3 of 5", "3 of 5");
      t.ok(t.checked(t.radio("3 stars")), "3 stars is checked");
      t.click(t.radio("5 stars"), "5 stars");
      await t.equal(() => t.testText("rating-text"), "5 of 5", "5 of 5");
      t.ok(!t.checked(t.radio("3 stars")), "only one is checked");
      const g = t.q("[role=radiogroup], fieldset");
      t.ok(g && /rating/i.test(t.nameOf(g) || t.norm(g.querySelector("legend")?.textContent)), "the group is named Rating");
    },
  },
  // ── data ─────────────────────────────────────────────────────────────────────────────────────────────────
  {
    id: "fetch-users", title: "Load with retry", category: "data",
    setup(t) {
      t.mock({ "GET /api/users": { seq: [{ status: 500, delay: 300, body: { error: "down" } }, { status: 200, delay: 300, body: [{ id: 1, name: "Ada Lovelace" }, { id: 2, name: "Alan Turing" }] }] } });
    },
    prompt: `On start, load users with GET /api/users (JSON array of { id, name }). While loading, show "Loading…"
(role="status"). On success, show the names as list items. If the request fails (network error or a non-2xx status),
show "Could not load users" and a button "Retry" that loads again (showing "Loading…" again meanwhile).`,
    async check(t) {
      await t.until(() => t.sees("Loading"), "Loading… while the first request runs", 280);
      await t.until(() => t.sees("Could not load users"), "a 500 shows Could not load users");
      t.ok(!t.sees("Loading"), "Loading is gone after the failure");
      t.click(t.button("Retry"), "Retry");
      await t.until(() => t.sees("Loading"), "Loading… again on retry", 280);
      await t.until(() => t.sees("Ada Lovelace") && t.sees("Alan Turing"), "the users after the retry");
      t.ok(t.qa("li, [role=listitem]").length >= 2, "names are list items");
      t.ok(!t.sees("Could not load users"), "the error is gone");
      t.ok(t.calls.length === 2, `two requests in all (${t.calls.length})`);
    },
  },
  {
    id: "search-debounce", title: "Debounced search", category: "data",
    setup(t) {
      const all = ["march", "marmalade", "marble", "mars", "maple", "mango"];
      t.mock({ "GET /api/search": (req) => ({ status: 200, delay: 50, body: all.filter((w) => w.startsWith(req.query.q ?? "")) }) });
    },
    prompt: `A field labelled "Search". 300 ms after the user stops typing, request GET /api/search?q=<text> (trimmed,
URL-encoded); the response is a JSON array of strings, shown as list items in data-testid="results". An empty query
clears the results without a request. Only the newest query's results may be shown.`,
    async check(t) {
      const res = () => t.qa('[data-testid="results"] li, [data-testid="results"] [role=listitem]').map((e) => t.norm(e.textContent)).join(",");
      t.type(t.field("Search"), "mar", { what: "Search field" });
      await t.sleep(150);
      t.ok(t.calls.length === 0, "no request while typing");
      await t.until(() => t.calls.length === 1, "one request after the pause", 1000);
      t.ok(t.calls[0].query.q === "mar", `q=mar (${t.calls[0].url})`);
      await t.equal(res, "march,marmalade,marble,mars", "results for mar");
      t.type(t.field("Search"), "marc");
      await t.equal(res, "march", "results for marc");
      t.ok(t.calls.length === 2, `one request per pause (${t.calls.length})`);
      t.type(t.field("Search"), "");
      await t.equal(res, "", "empty query clears the results");
      await t.sleep(400);
      t.ok(t.calls.length === 2, "no request for an empty query");
    },
  },
  {
    id: "pagination", title: "Paged list", category: "data",
    setup(t) {
      t.mock({ "GET /api/items": (req) => { const p = Number(req.query.page ?? 1); return { status: 200, delay: 60, body: { items: [1, 2, 3].map((i) => `Item ${(p - 1) * 3 + i}`), pages: 3 } }; } });
    },
    prompt: `A paged list. GET /api/items?page=<n> returns { items: string[], pages: number }. Show the items as list items,
data-testid="page" with "Page <n> of <pages>", and buttons "Previous" and "Next". Start on page 1. Previous is disabled
on the first page and Next on the last.`,
    async check(t) {
      await t.until(() => t.sees("Item 1"), "page 1 items");
      await t.equal(() => t.testText("page"), "Page 1 of 3", "Page 1 of 3");
      t.ok(t.disabled(t.button("Previous")), "Previous is disabled on page 1");
      t.click(t.button("Next"), "Next");
      await t.until(() => t.sees("Item 4") && !t.sees("Item 1"), "page 2 items");
      await t.equal(() => t.testText("page"), "Page 2 of 3", "Page 2 of 3");
      t.click(t.button("Next"));
      await t.until(() => t.sees("Item 7"), "page 3 items");
      await t.until(() => t.disabled(t.button("Next")), "Next is disabled on the last page");
      t.ok(t.calls.some((c) => c.query.page === "3"), "requested page=3");
      t.click(t.button("Previous"));
      await t.equal(() => t.testText("page"), "Page 2 of 3", "back to page 2");
    },
  },
  {
    id: "autosave", title: "Draft autosave", category: "data",
    setup() { localStorage.setItem("draft", "Hello from before"); },
    prompt: `A textarea labelled "Draft" that starts with the text saved in localStorage under the key "draft" (empty when
there is none). Typing saves the text to that key 500 ms after the user stops typing, then shows "Saved" in
data-testid="save-state" (which shows "Unsaved changes" while a save is pending). A button "Clear" empties the
textarea and removes the key at once.`,
    async check(t) {
      await t.equal(() => t.field("Draft")?.value, "Hello from before", "starts with the saved draft");
      t.type(t.field("Draft"), "New text");
      await t.until(() => t.testText("save-state") === "Unsaved changes", "Unsaved changes while pending", 400);
      t.ok(localStorage.getItem("draft") === "Hello from before", "not saved yet");
      await t.until(() => localStorage.getItem("draft") === "New text", "saved after the pause", 1500);
      await t.equal(() => t.testText("save-state"), "Saved", "Saved");
      t.click(t.button("Clear"), "Clear");
      await t.equal(() => t.field("Draft").value, "", "Clear empties the field");
      t.ok(localStorage.getItem("draft") === null, "Clear removes the key");
    },
  },
  // ── widgets and accessibility ────────────────────────────────────────────────────────────────────────────
  {
    id: "tabs", title: "Accessible tabs", category: "a11y",
    prompt: `Tabs following the WAI-ARIA pattern: a tablist with three tabs "Profile", "Settings", "Billing" and one tabpanel
showing "<tab> panel" (e.g. "Profile panel") for the selected tab. Profile is selected at first. The selected tab has
aria-selected="true" and tabindex 0, the others aria-selected="false" and tabindex -1. Clicking selects. ArrowRight /
ArrowLeft on a focused tab select and focus the next / previous tab, wrapping around; Home / End go to the first / last.`,
    async check(t) {
      const sel = () => t.qa("[role=tab]").find((e) => e.getAttribute("aria-selected") === "true");
      const panel = () => t.text(t.qa("[role=tabpanel]").find((p) => t.visible(p)) ?? null);
      await t.until(() => t.q("[role=tablist]") && t.qa("[role=tab]").length === 3, "a tablist with 3 tabs");
      await t.equal(() => t.norm(sel()?.textContent), "Profile", "Profile is selected");
      t.ok(panel().includes("Profile panel"), "Profile panel shows");
      t.ok(t.role("tab", "Settings").getAttribute("tabindex") === "-1", "unselected tabs have tabindex -1");
      t.click(t.role("tab", "Billing"));
      await t.equal(() => t.norm(sel()?.textContent), "Billing", "a click selects Billing");
      await t.until(() => panel().includes("Billing panel"), "Billing panel shows");
      t.role("tab", "Billing").focus(); t.key("ArrowRight");
      await t.equal(() => t.norm(sel()?.textContent), "Profile", "ArrowRight wraps to Profile");
      await t.until(() => t.focused() === t.role("tab", "Profile"), "focus follows");
      t.key("ArrowLeft");
      await t.equal(() => t.norm(sel()?.textContent), "Billing", "ArrowLeft wraps to Billing");
      t.key("Home");
      await t.equal(() => t.norm(sel()?.textContent), "Profile", "Home goes to the first");
      t.key("End");
      await t.equal(() => t.norm(sel()?.textContent), "Billing", "End goes to the last");
      t.ok(t.role("tab", "Billing").getAttribute("tabindex") === "0", "the selected tab has tabindex 0");
    },
  },
  {
    id: "modal-dialog", title: "Modal dialog", category: "a11y",
    prompt: `A button "Delete file" opens a modal dialog (role dialog, aria-modal="true", named by its heading "Delete file?")
with buttons "Cancel" and "Delete". On open, focus moves to "Cancel". Escape or Cancel closes it with
data-testid="status" showing "Kept"; Delete closes it with "Deleted". After closing, focus returns to "Delete file".
data-testid="status" is empty before any choice.`,
    async check(t) {
      await t.equal(() => t.testText("status"), "", "status is empty at first");
      const opener = t.button("Delete file");
      t.click(opener, "Delete file");
      const d = await t.until(() => t.role("dialog"), "a dialog opens");
      t.ok(d.matches("dialog:modal") || d.getAttribute("aria-modal") === "true", "the dialog is modal");
      t.ok(/delete file\?/i.test(t.nameOf(d) || t.norm(d.querySelector("h1,h2,h3,h4")?.textContent)), "the dialog is named Delete file?");
      await t.until(() => t.focused() === t.button("Cancel"), "focus moves to Cancel");
      t.key("Escape");
      await t.gone(() => t.role("dialog"), "Escape closes it");
      await t.equal(() => t.testText("status"), "Kept", "Escape keeps the file");
      await t.until(() => t.focused() === t.button("Delete file"), "focus returns to the opener");
      t.click(t.button("Delete file"));
      await t.until(() => t.role("dialog"), "opens again");
      t.click(t.all("button", "Delete").find((b) => b.closest("dialog, [role=dialog]")), "Delete in the dialog");
      await t.gone(() => t.role("dialog"), "Delete closes it");
      await t.equal(() => t.testText("status"), "Deleted", "Deleted");
    },
  },
  {
    id: "accordion", title: "Accordion", category: "a11y",
    prompt: `An accordion with three sections whose headers are buttons "Shipping", "Returns", "Warranty"; each controls
a panel with the text "<section> details" (e.g. "Shipping details"). At most one section is open: opening one closes
the others; clicking the open one closes it. All start closed. Each header button has aria-expanded and aria-controls
pointing to its panel's id; closed panels are hidden.`,
    async check(t) {
      const open = (n) => t.button(n)?.getAttribute("aria-expanded") === "true";
      await t.until(() => t.button("Shipping") && t.button("Returns") && t.button("Warranty"), "three header buttons");
      t.ok(!["Shipping", "Returns", "Warranty"].some(open), "all start closed");
      t.ok(!t.sees("Shipping details"), "closed panels are hidden");
      t.click(t.button("Shipping"));
      await t.until(() => open("Shipping") && t.sees("Shipping details"), "Shipping opens");
      const id = t.button("Shipping").getAttribute("aria-controls");
      t.ok(id && document.getElementById(id) && t.text(document.getElementById(id)).includes("Shipping details"), "aria-controls points to the panel");
      t.click(t.button("Returns"));
      await t.until(() => open("Returns") && !open("Shipping"), "opening Returns closes Shipping");
      await t.until(() => !t.sees("Shipping details") && t.sees("Returns details"), "only Returns details show");
      t.click(t.button("Returns"));
      await t.until(() => !open("Returns") && !t.sees("Returns details"), "clicking the open one closes it");
    },
  },
  {
    id: "dropdown-menu", title: "Menu button", category: "a11y",
    prompt: `A menu button "Actions" (aria-haspopup="menu", aria-expanded) that opens a menu (role menu) of three menu items
"Edit", "Duplicate", "Archive". When it opens, focus moves to the first item; ArrowDown / ArrowUp move focus between
items (wrapping). Enter or a click on an item chooses it: the menu closes, focus returns to "Actions", and
data-testid="last-action" shows the item's name. Escape and a click outside close it without choosing.`,
    async check(t) {
      const btn = () => t.button("Actions");
      await t.until(() => btn()?.getAttribute("aria-haspopup") === "menu" || btn()?.getAttribute("aria-haspopup") === "true", "an Actions button with aria-haspopup");
      t.ok(btn().getAttribute("aria-expanded") !== "true", "closed at first");
      t.click(btn());
      await t.until(() => t.role("[role=menu]"), "a menu opens");
      t.ok(btn().getAttribute("aria-expanded") === "true", "aria-expanded is true when open");
      await t.until(() => t.focused() === t.role("menuitem", "Edit"), "focus on the first item");
      t.key("ArrowDown");
      await t.until(() => t.focused() === t.role("menuitem", "Duplicate"), "ArrowDown moves to Duplicate");
      t.key("ArrowUp"); t.key("ArrowUp");
      await t.until(() => t.focused() === t.role("menuitem", "Archive"), "ArrowUp wraps to Archive");
      t.key("Enter");
      await t.gone(() => t.role("[role=menu]"), "Enter chooses and closes");
      await t.equal(() => t.testText("last-action"), "Archive", "last action Archive");
      await t.until(() => t.focused() === btn(), "focus returns to Actions");
      t.click(btn());
      await t.until(() => t.role("[role=menu]"), "opens again");
      t.key("Escape");
      await t.gone(() => t.role("[role=menu]"), "Escape closes it");
      t.click(btn());
      await t.until(() => t.role("[role=menu]"), "opens again");
      t.click(document.body);
      await t.gone(() => t.role("[role=menu]"), "a click outside closes it");
      t.click(btn());
      t.click(await t.until(() => t.role("menuitem", "Duplicate"), "Duplicate item"));
      await t.equal(() => t.testText("last-action"), "Duplicate", "a click chooses Duplicate");
    },
  },
  {
    id: "listbox", title: "Keyboard listbox", category: "a11y",
    prompt: `A single-select listbox (role listbox, labelled "Fruit") with options "Apple", "Banana", "Cherry", "Date" (role
option). The listbox itself is focusable (tabindex 0) and tracks the active option with aria-activedescendant
(options have ids). ArrowDown / ArrowUp move the active option (no wrap), Enter or Space selects it
(aria-selected="true" on the selected option only), a click selects an option. data-testid="picked" shows the
selected fruit (empty at first).`,
    async check(t) {
      const lb = await t.until(() => t.role("[role=listbox]"), "a listbox");
      t.ok(/fruit/i.test(t.nameOf(lb) || ""), "the listbox is labelled Fruit");
      lb.focus();
      t.key("ArrowDown", lb); t.key("ArrowDown", lb);
      await t.until(() => { const a = lb.getAttribute("aria-activedescendant"); return a && t.norm(document.getElementById(a)?.textContent) === "Banana"; }, "two ArrowDowns make Banana active (aria-activedescendant)");
      t.key("Enter", lb);
      await t.equal(() => t.testText("picked"), "Banana", "Enter selects Banana");
      t.ok(t.role("option", "Banana").getAttribute("aria-selected") === "true", "Banana is aria-selected");
      t.key("ArrowDown", lb); t.key("ArrowDown", lb); t.key("ArrowDown", lb);
      t.key(" ", lb);
      await t.equal(() => t.testText("picked"), "Date", "no wrap: Space selects Date");
      t.ok(t.all("option").filter((o) => o.getAttribute("aria-selected") === "true").length === 1, "one option selected");
      t.click(t.role("option", "Apple"));
      await t.equal(() => t.testText("picked"), "Apple", "a click selects Apple");
    },
  },
  {
    id: "toasts", title: "Toast notifications", category: "timers",
    prompt: `A button "Save". Each click adds a toast "Saved" (each toast in its own element with role="status") inside a
container with data-testid="toasts". A toast disappears by itself 1500 ms after it appeared, or at once with its
"Dismiss" button. Several toasts can be shown together.`,
    async check(t) {
      const n = () => t.qa('[data-testid="toasts"] [role=status]').filter((e) => t.visible(e)).length;
      t.click(t.button("Save"), "Save");
      await t.equal(n, 1, "one toast");
      await t.sleep(500);
      t.click(t.button("Save"));
      await t.equal(n, 2, "two toasts together");
      t.ok(t.text(t.testid("toasts")).includes("Saved"), "toast text Saved");
      await t.until(() => n() === 1, "the first disappears after 1500 ms", 1400);
      t.click(t.button("Dismiss"), "Dismiss");
      await t.equal(n, 0, "Dismiss removes it at once", 300);
      t.click(t.button("Save"));
      await t.equal(n, 1, "another toast");
      await t.until(() => n() === 0, "and it goes by itself", 2200);
    },
  },
  // ── app-level ────────────────────────────────────────────────────────────────────────────────────────────
  {
    id: "cart", title: "Shopping cart", category: "state",
    prompt: `A shop with three products: Notebook $4.50, Pen $1.25, Backpack $39.99. Each has a button "Add <name>".
The cart lists each added product once with its quantity in data-testid="qty-<name lowercased>" (e.g. qty-pen) and a
button "Remove one <name>" that lowers the quantity (a product at 0 leaves the cart). data-testid="total" shows
"Total: $<amount with two decimals>"; data-testid="count" the number of items (sum of quantities).`,
    async check(t) {
      await t.equal(() => t.testText("total"), "Total: $0.00", "empty cart");
      t.click(t.button("Add Pen"), "Add Pen"); t.click(t.button("Add Pen")); t.click(t.button("Add Notebook"), "Add Notebook");
      await t.equal(() => t.testText("qty-pen"), "2", "two pens");
      await t.equal(() => t.testText("total"), "Total: $7.00", "2 × 1.25 + 4.50");
      await t.equal(() => t.testText("count"), "3", "3 items");
      t.click(t.button("Add Backpack"), "Add Backpack");
      await t.equal(() => t.testText("total"), "Total: $46.99", "with a backpack");
      t.click(t.button("Remove one Pen"), "Remove one Pen");
      await t.equal(() => t.testText("qty-pen"), "1", "one pen left");
      t.click(t.button("Remove one Pen"));
      await t.until(() => !t.visible(t.testid("qty-pen")), "the pen leaves the cart at 0");
      await t.equal(() => t.testText("total"), "Total: $44.49", "notebook + backpack");
      await t.equal(() => t.testText("count"), "2", "2 items");
    },
  },
  {
    id: "theme-toggle", title: "Remembered dark mode", category: "state",
    setup() { localStorage.setItem("theme", "dark"); },
    prompt: `A toggle button "Dark mode" (aria-pressed shows whether dark mode is on). Dark mode puts the class "dark" on the
<html> element; light mode removes it. The choice is saved in localStorage under "theme" ("dark" / "light") and
restored on start (light when nothing is saved).`,
    async check(t) {
      await t.until(() => document.documentElement.classList.contains("dark"), "the saved dark theme is restored");
      await t.until(() => t.pressed(t.button("Dark mode")), "aria-pressed is true");
      t.click(t.button("Dark mode"));
      await t.until(() => !document.documentElement.classList.contains("dark"), "toggling removes the dark class");
      await t.until(() => !t.pressed(t.button("Dark mode")), "aria-pressed is false");
      t.ok(localStorage.getItem("theme") === "light", "light is saved");
      t.click(t.button("Dark mode"));
      await t.until(() => document.documentElement.classList.contains("dark") && localStorage.getItem("theme") === "dark", "dark again and saved");
    },
  },
  {
    id: "i18n-plural", title: "Language switch", category: "state",
    prompt: `A select labelled "Language" with options "English" and "Türkçe" (English first). A heading shows "Welcome" /
"Hoş geldiniz". A button "Add item" / "Öğe ekle" adds one item. data-testid="items" shows the item count with
correct plurals: English "No items", "1 item", "<n> items"; Turkish "Öğe yok", "1 öğe", "<n> öğe". Set the lang
attribute of the <html> element to "en" / "tr" to match.`,
    async check(t) {
      await t.until(() => t.role("heading", "Welcome"), "Welcome heading");
      await t.equal(() => t.testText("items"), "No items", "No items");
      t.click(t.button("Add item"), "Add item");
      await t.equal(() => t.testText("items"), "1 item", "1 item");
      t.click(t.button("Add item"));
      await t.equal(() => t.testText("items"), "2 items", "2 items");
      t.select(t.field("Language"), "Türkçe", "Language");
      await t.until(() => t.role("heading", "Hoş geldiniz"), "Turkish heading");
      await t.equal(() => t.testText("items"), "2 öğe", "2 öğe");
      t.ok(document.documentElement.lang === "tr", "html lang is tr");
      t.click(t.button("Öğe ekle"), "Öğe ekle");
      await t.equal(() => t.testText("items"), "3 öğe", "3 öğe");
      t.select(t.field("Language"), "English", "Language");
      await t.equal(() => t.testText("items"), "3 items", "back to English");
      t.ok(document.documentElement.lang === "en", "html lang is en");
    },
  },
  {
    id: "copy-button", title: "Copy to clipboard", category: "state",
    setup() {
      window.__copied = [];
      Object.defineProperty(navigator, "clipboard", { configurable: true, value: { writeText: async (s) => { window.__copied.push(s); } } });
    },
    prompt: `Show the invite code "MARCH-2026" in a code element with data-testid="code" and a button "Copy". Clicking copies the
code with navigator.clipboard.writeText; when that succeeds the button's text becomes "Copied!" for 1 second, then
"Copy" again.`,
    async check(t) {
      await t.equal(() => t.testText("code"), "MARCH-2026", "the code");
      t.click(t.button("Copy"), "Copy");
      await t.until(() => window.__copied.includes("MARCH-2026"), "the code is written to the clipboard");
      await t.until(() => t.button("Copied!"), "the button says Copied!");
      await t.sleep(600);
      t.ok(t.button("Copied!"), "still Copied! before 1 s");
      await t.until(() => t.button("Copy") && !t.button("Copied!"), "back to Copy after 1 s", 900);
    },
  },
];

export const taskById = Object.fromEntries(TASKS.map((x) => [x.id, x]));
