<script>
export default {
  name: "ThemeToggle",
  props: {
    initial: { type: String, default: "light" },
  },
  emits: ["change"],
  data() {
    return { theme: this.initial, clicks: 0 };
  },
  computed: {
    dark() {
      return this.theme === "dark";
    },
    label() {
      return this.dark ? "Switch to light" : "Switch to dark";
    },
  },
  methods: {
    toggle() {
      this.theme = this.dark ? "light" : "dark";
      this.clicks++;
      this.$emit("change", this.theme);
    },
  },
  watch: {
    theme(value) {
      document.documentElement.dataset.theme = value;
      localStorage.setItem("theme", value);
    },
  },
  mounted() {
    const saved = localStorage.getItem("theme");
    if (saved) this.theme = saved;
  },
};
</script>

<template>
  <button type="button" :aria-pressed="dark" :title="`${clicks} switches`" @click="toggle">
    <span aria-hidden="true">{{ dark ? "🌙" : "☀️" }}</span>
    {{ label }}
  </button>
</template>
