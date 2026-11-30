(() => {
  const models = {
    "Ледяная":"icy", "Каменистая":"rocky", "Садовый мир":"garden",
    "Газовый гигант":"gas", "Пустынная":"desert", "Лавовая":"lava",
    "Вулканическая":"lava", "Орбитальная станция":"station",
    "Пояс астероидов":"asteroids", "Ледяное поле":"ice-field", "Чёрная дыра":"black-hole",
  };
  const star = model => /^[OBAFGKM]$/i.test(model?.class) ?
    "object-star-"+model.class.toLowerCase()+".svg" : "object-unknown.svg";
  const site = model => "object-"+(models[model?.kind] ?? "unknown")+".svg";
  globalThis.AstraArt={star,site};
})();
