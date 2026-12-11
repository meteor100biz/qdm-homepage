(function (root) {
  "use strict";
  const groups = ["machining", "heat", "edm"];
  const methods = ["hour", "weight", "lump"];
  function price(value) {
    if (typeof value !== "number" || !Number.isSafeInteger(value) || value < 0) throw new Error("단가·임률은 0 이상의 정수로 입력해 주세요.");
    return value;
  }
  function label(value, name) {
    if (typeof value !== "string" || !value.trim() || value.trim().length > 80) throw new Error(`${name}은 1~80자로 입력해 주세요.`);
    return value.trim();
  }
  function validate(value) {
    if (!value || value.schemaVersion !== 1 || value.currency !== "KRW" || !Array.isArray(value.materials) || !Array.isArray(value.processing) || value.materials.length > 100 || value.processing.length > 100) throw new Error("견적 기준값 파일의 형식이 올바르지 않습니다.");
    const materials = value.materials.map(item => ({ grade: label(item.grade, "재질").toUpperCase(), unitPrice: price(item.unitPrice) }));
    const processing = value.processing.map(item => {
      if (!groups.includes(item.group) || !methods.includes(item.method)) throw new Error("가공 구분과 계산 방식을 확인해 주세요.");
      return { name: label(item.name, "가공 항목"), group: item.group, method: item.method, rate: price(item.rate) };
    });
    if (new Set(materials.map(item => item.grade)).size !== materials.length) throw new Error("같은 재질이 중복되어 있습니다.");
    if (new Set(processing.map(item => JSON.stringify([item.group, item.name, item.method]))).size !== processing.length) throw new Error("같은 가공 항목·구분·계산 방식이 중복되어 있습니다.");
    return { schemaVersion: 1, currency: "KRW", updatedAt: typeof value.updatedAt === "string" ? value.updatedAt : "", materials, processing };
  }
  function materialPrice(config, grade, currency = "KRW") {
    if (!config || config.currency !== currency) return null;
    return config.materials.find(item => item.grade === String(grade || "").trim().toUpperCase())?.unitPrice ?? null;
  }
  function processingRate(config, item, currency = "KRW") {
    if (!config || config.currency !== currency) return null;
    return config.processing.find(entry => entry.group === item.group && entry.name === String(item.name || "").trim() && entry.method === item.method)?.rate ?? null;
  }
  const api = { validate, materialPrice, processingRate };
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  else root.QdmQuotationDefaults = api;
})(typeof globalThis !== "undefined" ? globalThis : this);
