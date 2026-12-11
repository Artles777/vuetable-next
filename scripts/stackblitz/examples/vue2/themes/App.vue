<template>
  <main class="themes-example">
    <h1>
      Unstyled tables and the Tailwind preset
    </h1>
    <div class="controls">
      <label>Appearance
        <select v-model="mode">
          <option value="unstyled">
            Unstyled · application CSS only
          </option>
          <option value="tailwind">
            Unstyled + Tailwind preset
          </option>
          <option value="default">
            Default Semantic class names
          </option>
        </select>
      </label>
      <label>
        <input v-model="dark" :disabled="mode !== 'tailwind'" type="checkbox"/> Dark preset
      </label>
    </div>
    <div :class="{ dark: mode === 'tailwind' && dark }">
      <Vuetable :unstyled="mode !== 'default'" :css="tableCss" :fields="fields" :data="rows" :api-mode="false" >
      </Vuetable>
    </div>
    <p>
      Unstyled removes the library's decorative classes, not the browser's or this page's global CSS.
    </p>
    <p>
      The preset only supplies class names. This example includes a small prebuilt utility stylesheet in <code>
        tailwind.css
      </code>; a real Tailwind application should scan the preset when generating its CSS.
    </p>
    <p>
      Default mode restores Semantic UI class names. A complete Semantic UI theme is application-owned, not bundled by Vuetable.
    </p>
  </main>
</template>

<script>
import Vuetable from "vuetable-next";
import { tailwind } from "vuetable-next/themes/tailwind";
import "./tailwind.css";

export default {
  components: { Vuetable },
  data () {
    return {
      mode: "unstyled",
      dark: false,
      fields: [
        { name: "campaign", title: "Campaign" },
        { name: "channel", title: "Channel" },
        { name: "clicks", title: "Clicks" },
        { name: "revenue", title: "Revenue ($)" }
      ],
      rows: [
        { id: 1, campaign: "Spring launch", channel: "Search", clicks: 1240, revenue: 2580 },
        { id: 2, campaign: "Weekly newsletter", channel: "Email", clicks: 760, revenue: 1920 },
        { id: 3, campaign: "Partner referrals", channel: "Referral", clicks: 430, revenue: 1440 }
      ]
    };
  },
  computed: {
    tableCss () {
      return this.mode === "tailwind" ? { ...tailwind.table } : {};
    }
  }
};
</script>

<style>
.themes-example .controls { display: flex; flex-wrap: wrap; align-items: center; gap: 1rem; margin-bottom: 1rem; }
</style>
