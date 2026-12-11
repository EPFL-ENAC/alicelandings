<script setup lang="ts">
import { ref } from "vue";

// The EPFL cookie notice, as https://www.epfl.ch/js/epfl-cookie-consent.js
// shows it. The cookie has the same name, value and domain, so that an OK on
// any EPFL site also hides the notice here.
const COOKIE = "petitpois";

const TEXTS = {
  en: {
    message:
      "By continuing your browsing on this site, you agree to the use of cookies to improve your user experience and to make statistics of visits.",
    link: "Read the legal notice",
    href: "https://mediacom.epfl.ch/disclaimer",
  },
  fr: {
    message:
      "En poursuivant votre navigation sur ce site, vous acceptez l'utilisation de cookies pour améliorer votre expérience utilisateur et réaliser des statistiques de visites.",
    link: "Lire les mentions légales",
    href: "https://mediacom.epfl.ch/mentions-legales",
  },
};

const lang = document.documentElement.lang.startsWith("en") ? "en" : "fr";
const text = TEXTS[lang];
const visible = ref(
  !document.cookie.split("; ").some((c) => c.startsWith(`${COOKIE}=`))
);

function dismiss(): void {
  const host = window.location.hostname;
  // The last two labels (epfl.ch): the cookie is valid on all EPFL sites.
  const domain =
    host === "localhost" || host === "127.0.0.1"
      ? host
      : host.split(".").slice(-2).join(".");
  const expires = new Date(Date.now() + 365 * 24 * 3600 * 1000).toUTCString();
  document.cookie = `${COOKIE}=dismiss;expires=${expires};path=/;domain=${domain}`;
  visible.value = false;
}
</script>

<template>
  <div v-if="visible" class="cc-window" role="region" aria-label="Cookies">
    <span class="cc-message">
      {{ text.message }}
      <a
        class="cc-link"
        :href="text.href"
        target="_blank"
        rel="noopener noreferrer nofollow"
      >
        {{ text.link }}
      </a>
    </span>
    <button type="button" class="cc-btn cc-dismiss" @click="dismiss">OK</button>
  </div>
</template>

<style scoped>
.cc-window {
  position: fixed;
  left: 0;
  right: 0;
  bottom: 0;
  z-index: 9999;
  display: flex;
  align-items: center;
  box-sizing: border-box;
  padding: 1em 1.8em;
  overflow: hidden;
  font-family: Arial, sans-serif;
  font-size: 16px;
  line-height: 1.5em;
  color: #fff;
  background-color: rgba(69, 69, 69, 0.96);
}
.cc-message {
  flex: 1 1 auto;
  margin-right: 1em;
  font-size: 13px;
}
.cc-link {
  display: inline-block;
  padding: 0.2em;
  color: #fff;
  text-decoration: underline;
  opacity: 0.8;
}
.cc-link:hover {
  opacity: 1;
}
.cc-btn {
  padding: 0.4em 0.8em;
  font-size: 0.9em;
  font-weight: 700;
  text-align: center;
  white-space: nowrap;
  color: #fff;
  cursor: pointer;
  background-color: #e2001a;
  border: 2px solid transparent;
}
.cc-btn:hover {
  background-color: #ff1c36;
}
@media print {
  .cc-window {
    display: none;
  }
}
@media (max-width: 414px) and (orientation: portrait),
  (max-width: 736px) and (orientation: landscape) {
  .cc-window {
    flex-direction: column;
    align-items: unset;
  }
  .cc-message {
    margin-right: 0;
    margin-bottom: 1em;
  }
  .cc-btn {
    align-self: flex-start;
  }
}
</style>
