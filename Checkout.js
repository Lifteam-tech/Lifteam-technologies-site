
/* =========================================================
   LIFTEAM TECHNOLOGIES — CHECKOUT
   Brique 09 — Commandes / Paiements
   ========================================================= */

(() => {
  "use strict";

  const client = window.lifteamSupabase;

  const $ = (selector) => document.querySelector(selector);

  const elements = {
    loading: $("#checkoutLoading"),
    error: $("#checkoutError"),
    card: $("#checkoutCard"),
    result: $("#checkoutResult"),

    title: $("#courseTitle"),
    category: $("#courseCategory"),
    description: $("#courseDescription"),
    price: $("#coursePrice"),

    paymentSection: $("#paymentSection"),
    paymentMethod: $("#paymentMethod"),

    submitButton: $("#checkoutSubmit"),
    resultContent: $("#checkoutResultContent")
  };

  let currentCourse = null;

  /* ---------------------------------------------------------
     Utilitaires
     --------------------------------------------------------- */

  function showError(message) {
    if (!elements.error) return;

    elements.error.textContent = message;
    elements.error.style.display = "block";
  }

  function hideError() {
    if (!elements.error) return;
    elements.error.style.display = "none";
  }

  function showLoading(show) {
    if (!elements.loading) return;
    elements.loading.style.display = show ? "block" : "none";
  }

  function formatPrice(amount, currency = "USD") {
    const value = Number(amount || 0);

    if (value === 0) {
      return "GRATUIT";
    }

    return new Intl.NumberFormat("fr-FR", {
      style: "currency",
      currency
    }).format(value);
  }

  function getCourseSlug() {
    const params = new URLSearchParams(window.location.search);
    return params.get("course");
  }

  /* ---------------------------------------------------------
     Chargement de la formation
     --------------------------------------------------------- */

  async function loadCourse() {
    const slug = getCourseSlug();

    if (!slug) {
      throw new Error("Aucune formation n'a été sélectionnée.");
    }

    const { data, error } = await client
      .from("course_catalog")
      .select("*")
      .eq("slug", slug)
      .eq("active", true)
      .single();

    if (error) {
      console.error("Erreur course_catalog :", error);
      throw new Error("Impossible de récupérer cette formation.");
    }

    if (!data) {
      throw new Error("Formation introuvable.");
    }

    currentCourse = data;

    if (elements.title) {
      elements.title.textContent = data.title || data.name || "Formation";
    }

    if (elements.category) {
      elements.category.textContent =
        data.category || data.cat || "Formation Lifteam";
    }

    if (elements.description) {
      elements.description.textContent =
        data.description || "Formation professionnelle Lifteam.";
    }

    if (elements.price) {
      elements.price.textContent =
        formatPrice(data.price, data.currency || "USD");
    }

    /* EFS : formation gratuite */
    if (Number(data.price) === 0) {
      if (elements.paymentSection) {
        elements.paymentSection.style.display = "none";
      }

      if (elements.submitButton) {
        elements.submitButton.textContent =
          "Confirmer mon inscription gratuite";
      }
    } else {
      if (elements.paymentSection) {
        elements.paymentSection.style.display = "block";
      }

      if (elements.submitButton) {
        elements.submitButton.textContent = "Créer ma commande";
      }
    }
  }

  /* ---------------------------------------------------------
     Création de la commande
     --------------------------------------------------------- */

  async function createOrder() {
    if (!currentCourse) {
      throw new Error("La formation n'est pas chargée.");
    }

    const amount = Number(currentCourse.price || 0);
    const currency = currentCourse.currency || "USD";

    const { data, error } = await client.rpc(
      "create_lifteam_order",
      {
        p_product_name:
          currentCourse.title ||
          currentCourse.name ||
          "Formation Lifteam",

        p_amount: amount,

        p_currency: currency,

        p_course_slug: currentCourse.slug
      }
    );

    if (error) {
      console.error("Erreur création commande :", error);
      throw new Error(
        error.message || "Impossible de créer la commande."
      );
    }

    if (!data) {
      throw new Error("La commande n'a pas été créée.");
    }

    return data;
  }

  /* ---------------------------------------------------------
     Affichage du résultat
     --------------------------------------------------------- */

  function displayResult(order) {
    if (elements.card) {
      elements.card.style.display = "none";
    }

    if (elements.result) {
      elements.result.style.display = "block";
    }

    if (!elements.resultContent) return;

    const orderNumber =
      order.order_number ||
      order.orderNumber ||
      order.id ||
      "—";

    const status =
      order.status ||
      order.payment_status ||
      "pending";

    const isFree =
      Number(currentCourse?.price || 0) === 0;

    if (isFree) {
      elements.resultContent.innerHTML = `
        <div class="checkout-success">
          <h2>Inscription confirmée 🎉</h2>

          <p>
            Votre inscription à
            <strong>${escapeHtml(
              currentCourse.title || "cette formation"
            )}</strong>
            est confirmée.
          </p>

          <p>
            <strong>Numéro de commande :</strong>
            ${escapeHtml(String(orderNumber))}
          </p>

          <p>
            <strong>Statut :</strong>
            Confirmée
          </p>

          <p>
            Vous pouvez maintenant accéder à votre espace client.
          </p>

          <a href="client-space.html" class="btn">
            Accéder à mon espace
          </a>
        </div>
      `;

      return;
    }

    const paymentMethod =
      elements.paymentMethod?.value || "non_selectionne";

    elements.resultContent.innerHTML = `
      <div class="checkout-success">
        <h2>Commande créée ✅</h2>

        <p>
          Votre commande a bien été enregistrée.
        </p>

        <p>
          <strong>Formation :</strong>
          ${escapeHtml(
            currentCourse.title || "Formation Lifteam"
          )}
        </p>

        <p>
          <strong>Montant :</strong>
          ${escapeHtml(
            formatPrice(
              currentCourse.price,
              currentCourse.currency || "USD"
            )
          )}
        </p>

        <p>
          <strong>Mode de paiement :</strong>
          ${escapeHtml(paymentMethod)}
        </p>

        <p>
          <strong>Numéro de commande :</strong>
          ${escapeHtml(String(orderNumber))}
        </p>

        <p>
          <strong>Statut :</strong>
          ${escapeHtml(String(status))}
        </p>

        <div class="checkout-payment-notice">
          <strong>Prochaine étape :</strong>
          votre paiement devra être enregistré puis validé
          avant que la commande soit confirmée.
        </div>

        <a href="client-space.html" class="btn">
          Retour à mon espace
        </a>
      </div>
    `;
  }

  /* ---------------------------------------------------------
     Protection HTML
     --------------------------------------------------------- */

  function escapeHtml(value) {
    return String(value ?? "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#039;");
  }

  /* ---------------------------------------------------------
     Soumission
     --------------------------------------------------------- */

  async function handleSubmit(event) {
    event.preventDefault();

    hideError();

    if (!client) {
      showError(
        "Le système Supabase n'est pas disponible."
      );
      return;
    }

    try {
      if (elements.submitButton) {
        elements.submitButton.disabled = true;
        elements.submitButton.textContent = "Traitement...";
      }

      const { data: sessionData, error: sessionError } =
        await client.auth.getSession();

      if (sessionError) {
        throw new Error(
          "Impossible de vérifier votre connexion."
        );
      }

      const session = sessionData?.session;

      if (!session) {
        const redirect =
          encodeURIComponent(
            window.location.pathname +
            window.location.search
          );

        window.location.href =
          `login.html?redirect=${redirect}`;

        return;
      }

      if (
        currentCourse &&
        Number(currentCourse.price || 0) > 0 &&
        !elements.paymentMethod?.value
      ) {
        throw new Error(
          "Veuillez sélectionner un mode de paiement."
        );
      }

      const order = await createOrder();

      displayResult(order);

    } catch (error) {
      console.error("Checkout error :", error);

      showError(
        error?.message ||
        "Une erreur est survenue pendant la création de votre commande
