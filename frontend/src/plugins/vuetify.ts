import { createVuetify } from "vuetify";
import { md2 } from "vuetify/blueprints";
import "vuetify/styles";

export default createVuetify({
  blueprint: md2,
  theme: {
    defaultTheme: "light",
    themes: {
      light: {
        colors: {
          primary: "#000000",
          secondary: "#424242",
          accent: "#82B1FF",
          error: "#FF5252",
          info: "#2196F3",
          success: "#4CAF50",
          warning: "#FFC107",
        },
      },
    },
  },
});
