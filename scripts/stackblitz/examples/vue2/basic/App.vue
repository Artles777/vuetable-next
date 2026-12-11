<script>
import Vuetable from "vuetable-next";

export default {
  components: { Vuetable },
  data: () => ({ rows: [
    { id: 1, name: "Alex Morgan", email: "alex@example.com", amount: 125 },
    { id: 2, name: "Sam Rivera", email: "sam@example.com", amount: 240 },
    { id: 3, name: "Jordan Lee", email: "jordan@example.com", amount: 80 },
    { id: 4, name: "Taylor Park", email: "taylor@example.com", amount: 310 },
    { id: 5, name: "Casey Brown", email: "casey@example.com", amount: 65 },
    { id: 6, name: "Robin Chen", email: "robin@example.com", amount: 190 }
  ], fields: [{ name: "name", title: "Name" }, { name: "email", title: "Email" }] })
};
</script>

<template>
  <section>
    <h1>
      Your first table
    </h1>
    <Vuetable :api-mode="false" :data="rows" :fields="fields" >
    </Vuetable>

  </section>
</template>
