const CONTACTS_API_URL = "api/contactos.php";
const AUTH_API_URL = "api/auth.php";

const authScreen = document.getElementById("authScreen");
const agendaScreen = document.getElementById("agendaScreen");
const authForm = document.getElementById("authForm");
const authEmailInput = document.getElementById("authEmail");
const authPasswordInput = document.getElementById("authPassword");
const authSubmitBtn = document.getElementById("authSubmitBtn");
const authMessageBox = document.getElementById("authMessage");
const tabLogin = document.getElementById("tabLogin");
const tabRegister = document.getElementById("tabRegister");

const currentUserLabel = document.getElementById("currentUserLabel");
const logoutBtn = document.getElementById("logoutBtn");
const openFormBtn = document.getElementById("openFormBtn");
const searchInput = document.getElementById("searchInput");
const agendaMessageBox = document.getElementById("agendaMessage");
const sidebarItems = Array.from(document.querySelectorAll(".sidebar-item[data-section]"));

const contactFormPanel = document.getElementById("contactFormPanel");
const contactForm = document.getElementById("contactForm");
const contactIdInput = document.getElementById("contactId");
const etiquetaInput = document.getElementById("etiqueta");
const nombreInput = document.getElementById("nombre");
const apellidoInput = document.getElementById("apellido");
const correoInput = document.getElementById("correo");
const codigoPaisInput = document.getElementById("codigoPais");
const telefonoInput = document.getElementById("telefono");
const addEmailBtn = document.getElementById("addEmailBtn");
const addPhoneBtn = document.getElementById("addPhoneBtn");
const extraEmailsWrap = document.getElementById("extraEmails");
const extraPhonesWrap = document.getElementById("extraPhones");
const closeFormBtn = document.getElementById("closeFormBtn");
const avatarAddBtn = document.getElementById("avatarAddBtn");
const formAvatarInitial = document.getElementById("formAvatarInitial");

const saveBtn = document.getElementById("saveBtn");
const cancelEditBtn = document.getElementById("cancelEditBtn");
const formTitle = document.getElementById("formTitle");

const contactsSectionTitle = document.getElementById("contactsSectionTitle");
const contactsCounter = document.getElementById("contactsCounter");
const contactsList = document.getElementById("contactsList");
const contactsEmptyState = document.getElementById("contactsEmptyState");
const contactsBoard = document.getElementById("contactsBoard");
const emptyCreateBtn = document.getElementById("emptyCreateBtn");
const emptyTitle = contactsEmptyState?.querySelector(".empty-title");
const emptyText = contactsEmptyState?.querySelector(".empty-text");

const contactDetailPlaceholder = document.getElementById("contactDetailPlaceholder");
const contactDetailContent = document.getElementById("contactDetailContent");
const detailAvatar = document.getElementById("detailAvatar");
const detailTag = document.getElementById("detailTag");
const detailName = document.getElementById("detailName");
const detailEmail = document.getElementById("detailEmail");
const detailPhone = document.getElementById("detailPhone");
const detailExtraWrap = document.getElementById("detailExtraWrap");
const detailExtraList = document.getElementById("detailExtraList");
const detailFavoriteBtn = document.getElementById("detailFavoriteBtn");
const detailEditBtn = document.getElementById("detailEditBtn");
const detailDeleteBtn = document.getElementById("detailDeleteBtn");
const detailRestoreBtn = document.getElementById("detailRestoreBtn");
const detailDeleteForeverBtn = document.getElementById("detailDeleteForeverBtn");

const themeToggleBtn = document.getElementById("themeToggleBtn");

const THEME_STORAGE_KEY = "agenda-theme";
const DEFAULT_COUNTRY_CODE = "+502";

let authMode = "login";
let currentContacts = [];
let selectedContactId = "";
let currentSection = "contactos";

const SECTION_CONFIG = {
    contactos: {
        title: "Contactos",
        emptyTitle: "Todavia no tienes contactos",
        emptyText: "Comienza creando tu primer contacto.",
    },
    frecuentes: {
        title: "Frecuentes",
        emptyTitle: "No tienes contactos frecuentes",
        emptyText: "Marca como frecuente a las personas que consultas mas seguido.",
    },
    otros: {
        title: "Otros contactos",
        emptyTitle: "No hay otros contactos",
        emptyText: "Aqui apareceran los contactos que no estan marcados como frecuentes.",
    },
    papelera: {
        title: "Eliminados",
        emptyTitle: "No hay contactos eliminados",
        emptyText: "Los contactos eliminados apareceran aqui hasta que los restaures o los borres definitivamente.",
    },
};

function applyTheme(theme) {
    const normalizedTheme = theme === "dark" ? "dark" : "light";
    const isDark = normalizedTheme === "dark";

    document.documentElement.setAttribute("data-theme", normalizedTheme);

    if (themeToggleBtn) {
        themeToggleBtn.textContent = isDark ? "Modo claro" : "Modo oscuro";
        themeToggleBtn.setAttribute("aria-pressed", String(isDark));
        themeToggleBtn.setAttribute(
            "title",
            isDark ? "Cambiar a modo claro" : "Cambiar a modo oscuro"
        );
    }
}

function readSavedTheme() {
    try {
        return localStorage.getItem(THEME_STORAGE_KEY);
    } catch (error) {
        return null;
    }
}

function saveTheme(theme) {
    try {
        localStorage.setItem(THEME_STORAGE_KEY, theme);
    } catch (error) {
        // Ignora si el navegador bloquea el almacenamiento local.
    }
}

function getInitialTheme() {
    const savedTheme = readSavedTheme();
    if (savedTheme === "dark" || savedTheme === "light") {
        return savedTheme;
    }

    const prefersDark =
        typeof window.matchMedia === "function" &&
        window.matchMedia("(prefers-color-scheme: dark)").matches;

    return prefersDark ? "dark" : "light";
}

function toggleTheme() {
    const currentTheme = document.documentElement.getAttribute("data-theme") === "dark" ? "dark" : "light";
    const nextTheme = currentTheme === "dark" ? "light" : "dark";
    applyTheme(nextTheme);
    saveTheme(nextTheme);
}

function showMessage(element, text, type = "info") {
    element.textContent = text;
    element.className = text ? `message ${type}` : "message";
}

function escapeHtml(value) {
    return String(value ?? "")
        .replace(/&/g, "&amp;")
        .replace(/</g, "&lt;")
        .replace(/>/g, "&gt;")
        .replace(/\"/g, "&quot;")
        .replace(/'/g, "&#39;");
}

function normalizeText(value) {
    return String(value ?? "").trim();
}

function isEmailValid(email) {
    return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
}

function getInitial(name) {
    const clean = normalizeText(name);
    return clean ? clean.charAt(0).toUpperCase() : "#";
}

function getSectionConfig(section = currentSection) {
    return SECTION_CONFIG[section] || SECTION_CONFIG.contactos;
}

function isTrashSection(section = currentSection) {
    return section === "papelera";
}

function formatDateTime(value) {
    const clean = normalizeText(value);
    if (!clean) {
        return "";
    }

    const normalized = clean.includes("T") ? clean : clean.replace(" ", "T");
    const parsed = new Date(normalized);

    if (Number.isNaN(parsed.getTime())) {
        return clean;
    }

    return parsed.toLocaleString("es-GT");
}

function buildFullName(contact) {
    const parts = [normalizeText(contact.nombre), normalizeText(contact.apellido)].filter(Boolean);
    return parts.join(" ") || "Sin nombre";
}

function formatPhoneValue(phone, countryCode) {
    const normalizedPhone = normalizeText(phone);
    const normalizedCode = normalizeText(countryCode);

    if (!normalizedPhone) {
        return "";
    }

    if (!normalizedCode) {
        return normalizedPhone;
    }

    return `${normalizedCode} ${normalizedPhone}`;
}

function ensureEmailArray(value) {
    if (Array.isArray(value)) {
        return value.map((item) => normalizeText(item)).filter(Boolean);
    }

    if (typeof value === "string" && normalizeText(value) !== "") {
        try {
            const parsed = JSON.parse(value);
            return ensureEmailArray(parsed);
        } catch (error) {
            return [];
        }
    }

    return [];
}

function ensurePhoneArray(value) {
    if (Array.isArray(value)) {
        return value
            .map((item) => {
                if (typeof item === "string") {
                    const onlyPhone = normalizeText(item);
                    return onlyPhone
                        ? { codigo_pais: DEFAULT_COUNTRY_CODE, telefono: onlyPhone }
                        : null;
                }

                if (!item || typeof item !== "object") {
                    return null;
                }

                const telefono = normalizeText(item.telefono);
                if (!telefono) {
                    return null;
                }

                return {
                    codigo_pais: normalizeText(item.codigo_pais) || DEFAULT_COUNTRY_CODE,
                    telefono,
                };
            })
            .filter(Boolean);
    }

    if (typeof value === "string" && normalizeText(value) !== "") {
        try {
            const parsed = JSON.parse(value);
            return ensurePhoneArray(parsed);
        } catch (error) {
            return [];
        }
    }

    return [];
}

function normalizeContact(rawContact) {
    const base = rawContact && typeof rawContact === "object" ? rawContact : {};
    const favoriteRaw = base.es_frecuente;

    return {
        id: String(base.id ?? ""),
        nombre: normalizeText(base.nombre),
        apellido: normalizeText(base.apellido),
        etiqueta: normalizeText(base.etiqueta),
        correo: normalizeText(base.correo),
        codigo_pais: normalizeText(base.codigo_pais) || DEFAULT_COUNTRY_CODE,
        telefono: normalizeText(base.telefono),
        correos_extra: ensureEmailArray(base.correos_extra),
        telefonos_extra: ensurePhoneArray(base.telefonos_extra),
        es_frecuente:
            favoriteRaw === true ||
            favoriteRaw === 1 ||
            favoriteRaw === "1" ||
            normalizeText(favoriteRaw).toLowerCase() === "true",
        eliminado_en: normalizeText(base.eliminado_en),
    };
}

function getContactSummary(contact) {
    const details = [];
    const phoneText = formatPhoneValue(contact.telefono, contact.codigo_pais);

    if (phoneText) {
        details.push(phoneText);
    }

    if (contact.correo) {
        details.push(contact.correo);
    }

    return details.join(" | ") || "Sin telefono ni correo";
}

function getContactBadges(contact) {
    const badges = [];

    if (contact.es_frecuente) {
        badges.push('<span class="contact-badge contact-badge-favorite">Frecuente</span>');
    }

    if (contact.etiqueta) {
        badges.push(`<span class="contact-tag">${escapeHtml(contact.etiqueta)}</span>`);
    }

    return badges.join("");
}

function updateSectionUi() {
    const config = getSectionConfig();

    if (contactsSectionTitle) {
        contactsSectionTitle.textContent = config.title;
    }

    if (emptyTitle) {
        emptyTitle.textContent = config.emptyTitle;
    }

    if (emptyText) {
        emptyText.textContent = config.emptyText;
    }

    sidebarItems.forEach((button) => {
        button.classList.toggle("active", button.dataset.section === currentSection);
    });

    if (openFormBtn) {
        openFormBtn.disabled = isTrashSection();
        openFormBtn.title = isTrashSection() ? "No puedes crear contactos desde Eliminados." : "Crear contacto";
    }

    if (emptyCreateBtn) {
        emptyCreateBtn.hidden = isTrashSection();
    }

    renderContactDetail();
}

function setCurrentSection(section, options = {}) {
    currentSection = SECTION_CONFIG[section] ? section : "contactos";
    selectedContactId = "";
    closeContactPanelAndReset();
    updateSectionUi();

    if (options.skipLoad) {
        return;
    }

    showMessage(agendaMessageBox, "");
    loadContacts(searchInput.value.trim());
}

function createCountrySelect(selectedValue = DEFAULT_COUNTRY_CODE) {
    const select = document.createElement("select");
    select.className = "phone-code-select";
    select.setAttribute("aria-label", "Codigo de pais");

    Array.from(codigoPaisInput.options).forEach((option) => {
        const clone = option.cloneNode(true);
        select.appendChild(clone);
    });

    const cleanSelected = normalizeText(selectedValue) || DEFAULT_COUNTRY_CODE;
    const hasOption = Array.from(select.options).some((option) => option.value === cleanSelected);

    if (!hasOption && cleanSelected) {
        const customOption = document.createElement("option");
        customOption.value = cleanSelected;
        customOption.textContent = cleanSelected;
        select.appendChild(customOption);
    }

    select.value = cleanSelected;
    return select;
}

function createExtraEmailRow(value = "") {
    const row = document.createElement("div");
    row.className = "extra-row";

    const input = document.createElement("input");
    input.type = "email";
    input.className = "extra-email-input";
    input.maxLength = 150;
    input.placeholder = "correo@ejemplo.com";
    input.value = normalizeText(value);

    const removeBtn = document.createElement("button");
    removeBtn.type = "button";
    removeBtn.className = "remove-extra-btn";
    removeBtn.dataset.remove = "email";
    removeBtn.textContent = "x";
    removeBtn.title = "Quitar correo";

    row.appendChild(input);
    row.appendChild(removeBtn);

    return row;
}

function createExtraPhoneRow(entry = null) {
    const phoneEntry = entry || { codigo_pais: DEFAULT_COUNTRY_CODE, telefono: "" };

    const row = document.createElement("div");
    row.className = "extra-row extra-phone-row";

    const codeSelect = createCountrySelect(phoneEntry.codigo_pais);

    const phoneInput = document.createElement("input");
    phoneInput.type = "text";
    phoneInput.className = "extra-phone-input";
    phoneInput.maxLength = 25;
    phoneInput.placeholder = "Numero de telefono";
    phoneInput.value = normalizeText(phoneEntry.telefono);

    const removeBtn = document.createElement("button");
    removeBtn.type = "button";
    removeBtn.className = "remove-extra-btn";
    removeBtn.dataset.remove = "phone";
    removeBtn.textContent = "x";
    removeBtn.title = "Quitar telefono";

    row.appendChild(codeSelect);
    row.appendChild(phoneInput);
    row.appendChild(removeBtn);

    return row;
}

function collectExtraEmails() {
    const all = Array.from(extraEmailsWrap.querySelectorAll(".extra-email-input"))
        .map((input) => normalizeText(input.value))
        .filter(Boolean);

    const unique = [];
    all.forEach((email) => {
        if (!unique.includes(email)) {
            unique.push(email);
        }
    });

    return unique;
}

function collectExtraPhones() {
    const rows = Array.from(extraPhonesWrap.querySelectorAll(".extra-phone-row"));

    const entries = rows
        .map((row) => {
            const codeInput = row.querySelector(".phone-code-select");
            const phoneInput = row.querySelector(".extra-phone-input");
            const telefono = normalizeText(phoneInput?.value);

            if (!telefono) {
                return null;
            }

            return {
                codigo_pais: normalizeText(codeInput?.value) || DEFAULT_COUNTRY_CODE,
                telefono,
            };
        })
        .filter(Boolean);

    const unique = [];
    entries.forEach((entry) => {
        const exists = unique.some(
            (item) => item.codigo_pais === entry.codigo_pais && item.telefono === entry.telefono
        );

        if (!exists) {
            unique.push(entry);
        }
    });

    return unique;
}

function resetExtraFields() {
    extraEmailsWrap.innerHTML = "";
    extraPhonesWrap.innerHTML = "";
}

function updateFormAvatarPreview() {
    if (!formAvatarInitial) {
        return;
    }

    const draftName = [normalizeText(nombreInput.value), normalizeText(apellidoInput.value)]
        .filter(Boolean)
        .join(" ");

    formAvatarInitial.textContent = getInitial(draftName);
}

function setAuthMode(mode) {
    authMode = mode;
    const isLogin = mode === "login";

    tabLogin.classList.toggle("active", isLogin);
    tabRegister.classList.toggle("active", !isLogin);
    authSubmitBtn.textContent = isLogin ? "Entrar" : "Crear cuenta";
    authPasswordInput.value = "";
    showMessage(authMessageBox, "");
    closeContactPanelAndReset();
}

function setCurrentUser(correo = "") {
    const alias = correo ? correo.split("@")[0].toUpperCase() : "USUARIO";
    currentUserLabel.textContent = alias;
}

function resetContactForm() {
    contactForm.reset();
    contactIdInput.value = "";
    formTitle.textContent = "Nuevo contacto";
    saveBtn.textContent = "Guardar";

    if (codigoPaisInput) {
        codigoPaisInput.value = DEFAULT_COUNTRY_CODE;
    }

    resetExtraFields();
    updateFormAvatarPreview();
}

function openContactPanel() {
    contactFormPanel.hidden = false;
}

function closeContactPanel() {
    contactFormPanel.hidden = true;
}

function closeContactPanelAndReset() {
    closeContactPanel();
    resetContactForm();
}

function findContactById(id) {
    return currentContacts.find((contact) => String(contact.id) === String(id)) || null;
}

function renderContactDetail() {
    const selected = findContactById(selectedContactId);

    if (!selected) {
        contactDetailPlaceholder.hidden = false;
        contactDetailContent.hidden = true;
        return;
    }

    contactDetailPlaceholder.hidden = true;
    contactDetailContent.hidden = false;

    const fullName = buildFullName(selected);
    const primaryPhone = formatPhoneValue(selected.telefono, selected.codigo_pais) || "Sin telefono principal";
    const primaryEmail = selected.correo || "Sin correo principal";

    detailAvatar.textContent = getInitial(fullName);
    detailName.textContent = fullName;
    detailEmail.textContent = primaryEmail;
    detailPhone.textContent = primaryPhone;

    const labels = [];
    if (selected.es_frecuente) {
        labels.push("Frecuente");
    }

    if (selected.etiqueta) {
        labels.push(selected.etiqueta);
    }

    if (labels.length > 0) {
        detailTag.hidden = false;
        detailTag.textContent = labels.join(" | ");
    } else {
        detailTag.hidden = true;
        detailTag.textContent = "";
    }

    detailExtraList.innerHTML = "";

    selected.correos_extra.forEach((email) => {
        const item = document.createElement("li");
        item.textContent = `Correo extra: ${email}`;
        detailExtraList.appendChild(item);
    });

    selected.telefonos_extra.forEach((entry) => {
        const item = document.createElement("li");
        item.textContent = `Telefono extra: ${formatPhoneValue(entry.telefono, entry.codigo_pais)}`;
        detailExtraList.appendChild(item);
    });

    if (selected.eliminado_en) {
        const item = document.createElement("li");
        item.textContent = `Eliminado el: ${formatDateTime(selected.eliminado_en)}`;
        detailExtraList.appendChild(item);
    }

    detailExtraWrap.hidden = detailExtraList.children.length === 0;

    if (detailFavoriteBtn) {
        detailFavoriteBtn.hidden = Boolean(selected.eliminado_en);
        detailFavoriteBtn.textContent = selected.es_frecuente ? "Quitar de frecuentes" : "Marcar frecuente";
    }

    if (detailEditBtn) {
        detailEditBtn.hidden = Boolean(selected.eliminado_en);
    }

    if (detailDeleteBtn) {
        detailDeleteBtn.hidden = Boolean(selected.eliminado_en);
        detailDeleteBtn.textContent = "Eliminar";
    }

    if (detailRestoreBtn) {
        detailRestoreBtn.hidden = !selected.eliminado_en;
    }

    if (detailDeleteForeverBtn) {
        detailDeleteForeverBtn.hidden = !selected.eliminado_en;
    }
}

function renderContacts(contacts) {
    currentContacts = Array.isArray(contacts) ? contacts.map(normalizeContact) : [];
    contactsCounter.textContent = `(${currentContacts.length})`;

    if (!currentContacts.length) {
        selectedContactId = "";
        contactsList.innerHTML = "";
        contactsEmptyState.hidden = false;
        contactsBoard.hidden = true;
        renderContactDetail();
        return;
    }

    contactsEmptyState.hidden = true;
    contactsBoard.hidden = false;

    const selectedExists = currentContacts.some(
        (contact) => String(contact.id) === String(selectedContactId)
    );

    if (!selectedExists) {
        selectedContactId = String(currentContacts[0].id);
    }

    contactsList.innerHTML = currentContacts
        .map((contact) => {
            const id = String(contact.id);
            const activeClass = id === String(selectedContactId) ? "active" : "";
            const fullName = buildFullName(contact);
            const summary = getContactSummary(contact);
            const badges = getContactBadges(contact);
            const isDeleted = Boolean(contact.eliminado_en);

            let actions = `
                <button type="button" class="btn icon-action" data-action="editar" data-id="${escapeHtml(id)}">Editar</button>
                <button type="button" class="btn icon-action" data-action="frecuente" data-id="${escapeHtml(id)}">
                    ${contact.es_frecuente ? "Quitar" : "Frecuente"}
                </button>
                <button type="button" class="btn danger icon-action" data-action="eliminar" data-id="${escapeHtml(id)}">Eliminar</button>
            `;

            if (isDeleted) {
                actions = `
                    <button type="button" class="btn icon-action" data-action="restaurar" data-id="${escapeHtml(id)}">Restaurar</button>
                    <button type="button" class="btn danger icon-action" data-action="eliminar-permanente" data-id="${escapeHtml(id)}">Borrar</button>
                `;
            }

            return `
                <article class="contact-item ${activeClass} ${isDeleted ? "is-deleted" : ""}" data-id="${escapeHtml(id)}" role="listitem" tabindex="0">
                    <div class="contact-avatar">${escapeHtml(getInitial(fullName))}</div>
                    <div class="contact-meta">
                        <p class="contact-name">${escapeHtml(fullName)}</p>
                        <p class="contact-phone">${escapeHtml(summary)}</p>
                    </div>
                    ${badges ? `<div class="contact-badges">${badges}</div>` : ""}
                    <div class="contact-actions">
                        ${actions}
                    </div>
                </article>
            `;
        })
        .join("");

    renderContactDetail();
}

function selectContactById(id) {
    const nextId = String(id || "");
    if (!nextId || !findContactById(nextId)) {
        return;
    }

    selectedContactId = nextId;

    contactsList.querySelectorAll(".contact-item").forEach((item) => {
        item.classList.toggle("active", item.getAttribute("data-id") === nextId);
    });

    renderContactDetail();
}

function showAuthScreen(message = "", type = "info") {
    authScreen.hidden = false;
    agendaScreen.hidden = true;
    authForm.reset();
    setAuthMode("login");
    closeContactPanelAndReset();
    setCurrentUser("");

    searchInput.value = "";
    selectedContactId = "";
    currentSection = "contactos";
    updateSectionUi();
    renderContacts([]);

    if (message) {
        showMessage(authMessageBox, message, type);
    }
}

function showAgendaScreen(correo = "") {
    authScreen.hidden = true;
    agendaScreen.hidden = false;
    setCurrentUser(correo);
    showMessage(agendaMessageBox, "");
    closeContactPanelAndReset();
    selectedContactId = "";
    currentSection = "contactos";
    updateSectionUi();
}

function setEditMode(rawContact) {
    const contact = normalizeContact(rawContact);

    if (contact.eliminado_en) {
        showMessage(agendaMessageBox, "Restaura el contacto desde Eliminados antes de editarlo.", "info");
        return;
    }

    resetContactForm();

    contactIdInput.value = String(contact.id);
    nombreInput.value = contact.nombre;
    apellidoInput.value = contact.apellido;
    etiquetaInput.value = contact.etiqueta;
    correoInput.value = contact.correo;
    const mainCountryCode = contact.codigo_pais || DEFAULT_COUNTRY_CODE;
    const hasMainOption = Array.from(codigoPaisInput.options).some(
        (option) => option.value === mainCountryCode
    );

    if (!hasMainOption && mainCountryCode) {
        const customOption = document.createElement("option");
        customOption.value = mainCountryCode;
        customOption.textContent = mainCountryCode;
        codigoPaisInput.appendChild(customOption);
    }

    codigoPaisInput.value = mainCountryCode;
    telefonoInput.value = contact.telefono;

    contact.correos_extra.forEach((email) => {
        extraEmailsWrap.appendChild(createExtraEmailRow(email));
    });

    contact.telefonos_extra.forEach((entry) => {
        extraPhonesWrap.appendChild(createExtraPhoneRow(entry));
    });

    formTitle.textContent = "Editar contacto";
    saveBtn.textContent = "Actualizar";

    openContactPanel();
    selectContactById(contact.id);
    updateFormAvatarPreview();
    nombreInput.focus();
}

async function requestJson(url, options = {}) {
    const response = await fetch(url, {
        credentials: "same-origin",
        ...options,
    });

    let data = null;
    try {
        data = await response.json();
    } catch (error) {
        throw new Error("El servidor devolvio una respuesta invalida.");
    }

    return { status: response.status, data };
}

async function postToApi(url, params = {}) {
    const formData = new FormData();
    Object.entries(params).forEach(([key, value]) => formData.append(key, value));

    return requestJson(url, {
        method: "POST",
        body: formData,
    });
}

async function checkSession() {
    try {
        const { data } = await requestJson(`${AUTH_API_URL}?accion=estado`);
        if (data.ok && data.data?.autenticado) {
            showAgendaScreen(data.data.correo || "");
            await loadContacts();
            return;
        }

        showAuthScreen();
    } catch (error) {
        showAuthScreen("No se pudo verificar la sesion.", "error");
    }
}

async function handleAuthSubmit(event) {
    event.preventDefault();
    closeContactPanelAndReset();

    const correo = authEmailInput.value.trim().toLowerCase();
    const password = authPasswordInput.value.trim();

    if (!correo || !password) {
        showMessage(authMessageBox, "Correo y contrasena son obligatorios.", "error");
        return;
    }

    if (!correo.includes("@")) {
        showMessage(authMessageBox, "Ingresa un correo valido.", "error");
        return;
    }

    if (password.length < 6) {
        showMessage(authMessageBox, "La contrasena debe tener al menos 6 caracteres.", "error");
        return;
    }

    const accion = authMode === "login" ? "login" : "registro";

    try {
        const { data } = await postToApi(AUTH_API_URL, { accion, correo, password });

        if (!data.ok) {
            throw new Error(data.mensaje || "No se pudo completar la autenticacion.");
        }

        showAgendaScreen(data.data?.correo || correo);
        showMessage(agendaMessageBox, data.mensaje, "success");

        searchInput.value = "";
        selectedContactId = "";
        await loadContacts();
    } catch (error) {
        const msg = String(error.message || "");

        if (msg.includes("Correo no registrado")) {
            setAuthMode("register");
            authEmailInput.value = correo;
            authPasswordInput.value = password;
            showMessage(
                authMessageBox,
                "Ese correo no existe. Cambie a Crear cuenta automaticamente.",
                "info"
            );
            return;
        }

        if (msg.includes("ya esta registrado")) {
            setAuthMode("login");
            authEmailInput.value = correo;
            showMessage(
                authMessageBox,
                "Ese correo ya existe. Cambie a Iniciar sesion automaticamente.",
                "info"
            );
            return;
        }

        showMessage(authMessageBox, msg, "error");
    }
}

async function logout() {
    try {
        const { data } = await postToApi(AUTH_API_URL, { accion: "logout" });
        if (!data.ok) {
            throw new Error(data.mensaje || "No se pudo cerrar sesion.");
        }

        showAuthScreen("Sesion cerrada.", "success");
    } catch (error) {
        showMessage(agendaMessageBox, error.message, "error");
    }
}

async function loadContacts(search = "") {
    try {
        const { status, data } = await requestJson(
            `${CONTACTS_API_URL}?accion=listar&buscar=${encodeURIComponent(search)}&seccion=${encodeURIComponent(currentSection)}`
        );

        if (status === 401) {
            showAuthScreen("Tu sesion expiro. Inicia sesion de nuevo.", "error");
            return;
        }

        if (!data.ok) {
            throw new Error(data.mensaje || "No se pudo obtener la lista.");
        }

        renderContacts(data.data || []);
    } catch (error) {
        showMessage(agendaMessageBox, error.message, "error");
    }
}

async function saveContact(event) {
    event.preventDefault();

    if (isTrashSection()) {
        showMessage(agendaMessageBox, "No puedes crear ni editar contactos desde Eliminados.", "info");
        return;
    }

    const id = normalizeText(contactIdInput.value);
    const activeContact = id ? findContactById(id) : null;
    const nombre = normalizeText(nombreInput.value);
    const apellido = normalizeText(apellidoInput.value);
    const etiqueta = normalizeText(etiquetaInput.value);
    const correo = normalizeText(correoInput.value).toLowerCase();
    const codigo_pais = normalizeText(codigoPaisInput.value) || DEFAULT_COUNTRY_CODE;
    const telefono = normalizeText(telefonoInput.value);
    const es_frecuente = activeContact ? (activeContact.es_frecuente ? 1 : 0) : currentSection === "frecuentes" ? 1 : 0;
    const correosExtra = collectExtraEmails().filter((email) => email !== correo);
    const telefonosExtra = collectExtraPhones().filter(
        (entry) => !(entry.codigo_pais === codigo_pais && entry.telefono === telefono)
    );

    if (!nombre || !telefono) {
        showMessage(agendaMessageBox, "Nombre y telefono son obligatorios.", "error");
        return;
    }

    if (correo && !isEmailValid(correo)) {
        showMessage(agendaMessageBox, "Ingresa un correo principal valido.", "error");
        return;
    }

    const invalidExtra = correosExtra.find((email) => !isEmailValid(email));
    if (invalidExtra) {
        showMessage(agendaMessageBox, "Hay un correo extra invalido.", "error");
        return;
    }

    selectedContactId = id || selectedContactId;

    try {
        const accion = id ? "editar" : "agregar";
        const { status, data } = await postToApi(CONTACTS_API_URL, {
            accion,
            id,
            nombre,
            apellido,
            etiqueta,
            correo,
            codigo_pais,
            telefono,
            es_frecuente,
            correos_extra: JSON.stringify(correosExtra),
            telefonos_extra: JSON.stringify(telefonosExtra),
        });

        if (status === 401) {
            showAuthScreen("Tu sesion expiro. Inicia sesion de nuevo.", "error");
            return;
        }

        if (!data.ok) {
            throw new Error(data.mensaje || "No se pudo guardar el contacto.");
        }

        showMessage(agendaMessageBox, data.mensaje, "success");
        closeContactPanelAndReset();
        await loadContacts(searchInput.value.trim());
    } catch (error) {
        showMessage(agendaMessageBox, error.message, "error");
    }
}

async function deleteContact(id) {
    const contact = findContactById(id);
    if (!contact) {
        return;
    }

    const confirmed = confirm(`Seguro que deseas eliminar a ${buildFullName(contact)}? Podras restaurarlo desde Eliminados.`);
    if (!confirmed) {
        return;
    }

    try {
        const { status, data } = await postToApi(CONTACTS_API_URL, {
            accion: "eliminar",
            id,
        });

        if (status === 401) {
            showAuthScreen("Tu sesion expiro. Inicia sesion de nuevo.", "error");
            return;
        }

        if (!data.ok) {
            throw new Error(data.mensaje || "No se pudo eliminar.");
        }

        showMessage(agendaMessageBox, data.mensaje, "success");

        if (String(selectedContactId) === String(id)) {
            selectedContactId = "";
        }

        await loadContacts(searchInput.value.trim());
    } catch (error) {
        showMessage(agendaMessageBox, error.message, "error");
    }
}

async function restoreContact(id) {
    const contact = findContactById(id);
    if (!contact) {
        return;
    }

    try {
        const { status, data } = await postToApi(CONTACTS_API_URL, {
            accion: "restaurar",
            id,
        });

        if (status === 401) {
            showAuthScreen("Tu sesion expiro. Inicia sesion de nuevo.", "error");
            return;
        }

        if (!data.ok) {
            throw new Error(data.mensaje || "No se pudo restaurar.");
        }

        showMessage(agendaMessageBox, data.mensaje, "success");

        if (String(selectedContactId) === String(id)) {
            selectedContactId = "";
        }

        await loadContacts(searchInput.value.trim());
    } catch (error) {
        showMessage(agendaMessageBox, error.message, "error");
    }
}

async function deleteContactForever(id) {
    const contact = findContactById(id);
    if (!contact) {
        return;
    }

    const confirmed = confirm(`Seguro que deseas borrar definitivamente a ${buildFullName(contact)}?`);
    if (!confirmed) {
        return;
    }

    try {
        const { status, data } = await postToApi(CONTACTS_API_URL, {
            accion: "eliminar_permanente",
            id,
        });

        if (status === 401) {
            showAuthScreen("Tu sesion expiro. Inicia sesion de nuevo.", "error");
            return;
        }

        if (!data.ok) {
            throw new Error(data.mensaje || "No se pudo borrar definitivamente.");
        }

        showMessage(agendaMessageBox, data.mensaje, "success");

        if (String(selectedContactId) === String(id)) {
            selectedContactId = "";
        }

        await loadContacts(searchInput.value.trim());
    } catch (error) {
        showMessage(agendaMessageBox, error.message, "error");
    }
}

async function toggleFavoriteContact(id) {
    const contact = findContactById(id);
    if (!contact) {
        return;
    }

    try {
        const { status, data } = await postToApi(CONTACTS_API_URL, {
            accion: "frecuente",
            id,
            es_frecuente: contact.es_frecuente ? "0" : "1",
        });

        if (status === 401) {
            showAuthScreen("Tu sesion expiro. Inicia sesion de nuevo.", "error");
            return;
        }

        if (!data.ok) {
            throw new Error(data.mensaje || "No se pudo actualizar el estado del contacto.");
        }

        showMessage(agendaMessageBox, data.mensaje, "success");

        if (currentSection === "frecuentes" || currentSection === "otros") {
            selectedContactId = "";
        }

        await loadContacts(searchInput.value.trim());
    } catch (error) {
        showMessage(agendaMessageBox, error.message, "error");
    }
}

function handleListInteraction(event) {
    const target = event.target;
    if (!(target instanceof HTMLElement)) {
        return;
    }

    const actionButton = target.closest("button[data-action]");
    if (actionButton) {
        const action = actionButton.getAttribute("data-action");
        const id = actionButton.getAttribute("data-id");

        if (!action || !id) {
            return;
        }

        if (action === "editar") {
            const contact = findContactById(id);
            if (contact) {
                setEditMode(contact);
            }
            return;
        }

        if (action === "eliminar") {
            deleteContact(id);
            return;
        }

        if (action === "frecuente") {
            toggleFavoriteContact(id);
            return;
        }

        if (action === "restaurar") {
            restoreContact(id);
            return;
        }

        if (action === "eliminar-permanente") {
            deleteContactForever(id);
        }
        return;
    }

    const item = target.closest(".contact-item[data-id]");
    if (!item) {
        return;
    }

    const id = item.getAttribute("data-id");
    if (id) {
        selectContactById(id);
    }
}

function handleListKeyboard(event) {
    const target = event.target;
    if (!(target instanceof HTMLElement)) {
        return;
    }

    if (target.closest("button[data-action]")) {
        return;
    }

    const item = target.closest(".contact-item[data-id]");
    if (!item) {
        return;
    }

    if (event.key !== "Enter" && event.key !== " ") {
        return;
    }

    event.preventDefault();
    const id = item.getAttribute("data-id");
    if (id) {
        selectContactById(id);
    }
}

function handleExtrasClick(event) {
    const target = event.target;
    if (!(target instanceof HTMLElement)) {
        return;
    }

    const button = target.closest("button[data-remove]");
    if (!button) {
        return;
    }

    const row = button.closest(".extra-row");
    if (row) {
        row.remove();
    }
}

function openCreateForm() {
    if (isTrashSection()) {
        showMessage(agendaMessageBox, "No puedes crear contactos desde Eliminados.", "info");
        return;
    }

    resetContactForm();
    openContactPanel();
    nombreInput.focus();
}

tabLogin.addEventListener("click", () => setAuthMode("login"));
tabRegister.addEventListener("click", () => setAuthMode("register"));
authForm.addEventListener("submit", handleAuthSubmit);

if (themeToggleBtn) {
    themeToggleBtn.addEventListener("click", toggleTheme);
}

logoutBtn.addEventListener("click", logout);
openFormBtn.addEventListener("click", openCreateForm);

sidebarItems.forEach((button) => {
    button.addEventListener("click", () => {
        const section = button.dataset.section || "contactos";
        setCurrentSection(section);
    });
});

if (emptyCreateBtn) {
    emptyCreateBtn.addEventListener("click", openCreateForm);
}

searchInput.addEventListener("input", () => {
    loadContacts(searchInput.value.trim());
});

contactsList.addEventListener("click", handleListInteraction);
contactsList.addEventListener("keydown", handleListKeyboard);
contactForm.addEventListener("submit", saveContact);

if (addEmailBtn) {
    addEmailBtn.addEventListener("click", () => {
        const row = createExtraEmailRow();
        extraEmailsWrap.appendChild(row);
        const input = row.querySelector("input");
        if (input) {
            input.focus();
        }
    });
}

if (addPhoneBtn) {
    addPhoneBtn.addEventListener("click", () => {
        const row = createExtraPhoneRow();
        extraPhonesWrap.appendChild(row);
        const input = row.querySelector(".extra-phone-input");
        if (input) {
            input.focus();
        }
    });
}

extraEmailsWrap.addEventListener("click", handleExtrasClick);
extraPhonesWrap.addEventListener("click", handleExtrasClick);

if (nombreInput) {
    nombreInput.addEventListener("input", updateFormAvatarPreview);
}

if (apellidoInput) {
    apellidoInput.addEventListener("input", updateFormAvatarPreview);
}

if (avatarAddBtn) {
    avatarAddBtn.addEventListener("click", () => {
        showMessage(agendaMessageBox, "Carga de foto: disponible en una siguiente mejora.", "info");
    });
}

if (closeFormBtn) {
    closeFormBtn.addEventListener("click", () => {
        closeContactPanelAndReset();
    });
}

cancelEditBtn.addEventListener("click", (event) => {
    event.preventDefault();
    closeContactPanelAndReset();
});

if (detailEditBtn) {
    detailEditBtn.addEventListener("click", () => {
        const contact = findContactById(selectedContactId);
        if (contact) {
            setEditMode(contact);
        }
    });
}

if (detailFavoriteBtn) {
    detailFavoriteBtn.addEventListener("click", () => {
        if (selectedContactId) {
            toggleFavoriteContact(selectedContactId);
        }
    });
}

if (detailDeleteBtn) {
    detailDeleteBtn.addEventListener("click", () => {
        if (selectedContactId) {
            deleteContact(selectedContactId);
        }
    });
}

if (detailRestoreBtn) {
    detailRestoreBtn.addEventListener("click", () => {
        if (selectedContactId) {
            restoreContact(selectedContactId);
        }
    });
}

if (detailDeleteForeverBtn) {
    detailDeleteForeverBtn.addEventListener("click", () => {
        if (selectedContactId) {
            deleteContactForever(selectedContactId);
        }
    });
}

document.addEventListener("keydown", (event) => {
    if (event.key === "Escape" && !contactFormPanel.hidden) {
        closeContactPanelAndReset();
    }
});

applyTheme(getInitialTheme());
updateSectionUi();
updateFormAvatarPreview();
checkSession();
