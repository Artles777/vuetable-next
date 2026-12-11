const imported = require("axios");
const axios = imported.default || imported;

module.exports = function configureApi () {
  const requests = [];
  const interceptor = axios.interceptors.request.use(configuration => {
    configuration.headers.set("X-Root-Consumer", "same-singleton");
    return configuration;
  });
  const previousAdapter = axios.defaults.adapter;
  axios.defaults.adapter = configuration => {
    const header = configuration.headers.get("X-Root-Consumer");
    if (header !== "same-singleton") return Promise.reject(new Error("Consumer Axios interceptor was not used"));
    requests.push({ url: configuration.url, method: configuration.method, header });
    return Promise.resolve({
      status: 200, statusText: "OK", headers: {}, config: configuration,
      data: { data: [{ id: 2, name: "Default Axios API row" }], pagination: { current_page: 1, last_page: 1, per_page: 10, total: 1 } }
    });
  };
  return {
    requests,
    restore () {
      axios.interceptors.request.eject(interceptor);
      axios.defaults.adapter = previousAdapter;
    }
  };
};
