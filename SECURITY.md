# Security Policy

## Report a vulnerability

Do not open a public issue. Use the
[private vulnerability report form](https://github.com/EPFL-ENAC/alicelandings/security/advisories/new)
of this repository. Only the maintainers can read the report.

## By design

These items are correct for our design. They are not vulnerabilities.

- The container sends no `Strict-Transport-Security` header. The EPFL load
  balancer adds this header and redirects HTTP to HTTPS before a request gets
  to the container. If the site is served without this load balancer, that is
  a vulnerability.
- The production build publishes source maps (`build.sourcemap` in
  `frontend/vite.config.ts`). The source code is public under the GPL, so the
  maps show nothing new. If this repository becomes private, that is a
  vulnerability.
- `frontend/src/views/PlhebiciteView.vue` renders the category descriptions
  with `v-html`. The descriptions are constants in
  `frontend/src/views/plhebiciteData.ts`, written by the developers. If a
  description comes from a file, an API or a user, that is a vulnerability.
