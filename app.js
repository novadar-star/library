const STORAGE_KEY = "library-books";
const COVER_WIDTH = 480; // sharp on high-resolution screens, small enough to save

class Book {
    constructor({ id = createId(), title, author, pages = "", notes = "", read = false, cover = "" }) {
        this.id = id;
        this.title = title;
        this.author = author;
        this.pages = pages;
        this.notes = notes;
        this.read = read;
        this.cover = cover;
    }

    toggleRead() {
        this.read = !this.read;
    }
}

const starterBooks = [
    { title: "Snakewood", author: "Adrian Selby", pages: 410, notes: "best book ever :3", read: true, cover: "./img/snakewood.jpg" },
    { title: "The Peculiars' Tale", author: "Anak ni Rizal", pages: 230, notes: "Done", read: true, cover: "./img/peculiar.jpg" },
];

const list = document.querySelector("#books");
const summary = document.querySelector("#summary");
const empty = document.querySelector("#empty");
const dialog = document.querySelector("#dialog");
const form = document.querySelector("#book-form");
const formError = document.querySelector("#form-error");

let myLibrary = load();

function createId() {
    return `${Date.now()}-${Math.random().toString(16).slice(2)}`;
}

function load() {
    try {
        const saved = JSON.parse(localStorage.getItem(STORAGE_KEY));
        if (Array.isArray(saved)) return saved.map((book) => new Book(book));
    } catch {
        // Nothing saved yet, or the browser blocks storage.
    }
    return starterBooks.map((book) => new Book(book));
}

// Returns false when the browser has no room left.
function save() {
    try {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(myLibrary));
        return true;
    } catch {
        return false;
    }
}

function element(tag, text, className) {
    const node = document.createElement(tag);
    if (text) node.textContent = text; // textContent keeps typed HTML as plain text
    if (className) node.className = className;
    return node;
}

function button(text, action, label, className) {
    const node = element("button", text, className);
    node.type = "button";
    node.dataset.action = action;
    node.setAttribute("aria-label", label);
    return node;
}

function bookCard(book) {
    const card = element("li", "", "book");
    card.dataset.id = book.id;

    let cover;
    if (book.cover) {
        cover = element("img", "", "cover");
        cover.src = book.cover;
        cover.alt = `Cover of ${book.title}`;
    } else {
        cover = element("div", book.title, "cover");
        cover.setAttribute("aria-hidden", "true");
    }

    const details = element("div", "", "details");
    details.append(element("h2", book.title), element("p", book.author));
    if (book.pages) details.append(element("p", `${book.pages} ${Number(book.pages) === 1 ? "page" : "pages"}`));
    if (book.notes) details.append(element("p", book.notes));

    const buttons = element("div", "", "buttons");
    buttons.append(
        button(
            book.read ? "Read" : "Unread",
            "toggle",
            `${book.title} is ${book.read ? "read" : "unread"}. Mark as ${book.read ? "unread" : "read"}`,
            book.read ? "is-read" : "",
        ),
        button("Remove", "remove", `Remove ${book.title}`),
    );
    details.append(buttons);
    card.append(cover, details);
    return card;
}

function render() {
    list.replaceChildren(...myLibrary.map(bookCard));
    empty.hidden = myLibrary.length > 0;
    const read = myLibrary.filter((book) => book.read).length;
    summary.textContent = `${myLibrary.length} ${myLibrary.length === 1 ? "book" : "books"}, ${read} read`;
}

// Shrinks a photo so it fits in the browser's storage.
async function readCover(file) {
    const url = URL.createObjectURL(file);
    try {
        const image = new Image();
        image.src = url;
        await image.decode();
        const scale = Math.min(1, COVER_WIDTH / image.naturalWidth);
        const canvas = document.createElement("canvas");
        canvas.width = Math.round(image.naturalWidth * scale);
        canvas.height = Math.round(image.naturalHeight * scale);
        const context = canvas.getContext("2d");
        context.fillStyle = "#fff";
        context.fillRect(0, 0, canvas.width, canvas.height);
        context.imageSmoothingQuality = "high";
        context.drawImage(image, 0, 0, canvas.width, canvas.height);
        return canvas.toDataURL("image/jpeg", 0.88);
    } finally {
        URL.revokeObjectURL(url);
    }
}

list.addEventListener("click", (event) => {
    const action = event.target.dataset.action;
    if (!action) return;
    const id = event.target.closest(".book").dataset.id;

    if (action === "remove") myLibrary = myLibrary.filter((book) => book.id !== id);
    else myLibrary.find((book) => book.id === id).toggleRead();

    save();
    render();
    // The clicked button was redrawn, so put keyboard focus back in a sensible place.
    const next = action === "toggle" ? [...list.children].find((card) => card.dataset.id === id) : null;
    (next?.querySelector("[data-action='toggle']") ?? document.querySelector("#add-book")).focus();
});

document.querySelector("#add-book").addEventListener("click", () => {
    form.reset();
    formError.textContent = "";
    dialog.showModal();
});

document.querySelector("#cancel").addEventListener("click", () => dialog.close());

form.addEventListener("submit", async (event) => {
    event.preventDefault();
    const data = new FormData(form);
    const title = data.get("title").trim();
    const author = data.get("author").trim();
    if (!title || !author) {
        formError.textContent = "Add a title and an author.";
        return;
    }

    const submit = form.querySelector("[type='submit']");
    submit.disabled = true;
    try {
        const file = data.get("cover");
        const cover = file.size ? await readCover(file) : "";
        myLibrary.push(new Book({ title, author, pages: data.get("pages"), notes: data.get("notes").trim(), read: data.has("read"), cover }));
        if (!save()) {
            myLibrary.pop();
            formError.textContent = "Your browser has no room left to save this. Try without a cover photo, or remove a book.";
            return;
        }
        render();
        dialog.close();
    } catch {
        formError.textContent = "That photo couldn't be opened. Try a JPG or PNG.";
    } finally {
        submit.disabled = false;
    }
});

render();
