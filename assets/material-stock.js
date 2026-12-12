(function (root) {
  "use strict";
  const positive = value => typeof value === "number" && Number.isFinite(value) && value > 0;
  const integer = value => Number.isSafeInteger(value) && value > 0;
  function validate(db) {
    if (!db || db.schemaVersion !== 1 || !Array.isArray(db.records) || !Array.isArray(db.sources) || db.records.length > 10000) throw new Error("공급 규격 DB 형식이 올바르지 않습니다.");
    const sources = new Set();
    for (const source of db.sources) {
      if (typeof source.id !== "string" || sources.has(source.id) || typeof source.supplier !== "string" || !/^https:\/\//.test(source.url)) throw new Error("공급 규격의 출처를 확인해 주세요.");
      sources.add(source.id);
    }
    const ids = new Set();
    for (const item of db.records) {
      if (item.kind === "order-cut") {
        if (typeof item.id !== "string" || ids.has(item.id) || !sources.has(item.sourceId) || !Array.isArray(item.grades) || !item.grades.length || !item.grades.every(grade => typeof grade === "string" && grade.trim()) || item.autoRecommend !== false || item.quoteReference !== true || item.confirmationRequired !== true || ![item.widthMinMm,item.widthMaxMm,item.lengthMinMm,item.lengthMaxMm,item.thicknessMinMm,item.thicknessMaxMm,item.thicknessStepMm].every(integer) || item.widthMinMm > item.widthMaxMm || item.lengthMinMm > item.lengthMaxMm || item.thicknessMinMm > item.thicknessMaxMm) throw new Error("주문 절단 참고 범위와 확인 필요 표시를 확인해 주세요.");
        ids.add(item.id);
        continue;
      }
      if (typeof item.id !== "string" || ids.has(item.id) || !sources.has(item.sourceId) || !Array.isArray(item.grades) || !item.grades.every(grade => typeof grade === "string" && grade.trim()) || !positive(item.thicknessMm) || !Array.isArray(item.widthsMm) || !item.widthsMm.length || !item.widthsMm.every(positive) || !["fixed", "width-cut"].includes(item.kind) || typeof item.autoRecommend !== "boolean") throw new Error("공급 규격 조합이 올바르지 않습니다.");
      ids.add(item.id);
      if (item.autoRecommend) {
        if (item.heatTreated) throw new Error("열처리 완제품은 일반 원소재 자동 추천에서 제외해야 합니다.");
        if (!integer(item.thicknessMm) || !item.widthsMm.every(integer)) throw new Error("소수점 호칭규격은 자동 추천할 수 없습니다.");
        if (item.kind === "fixed" ? !integer(item.lengthMm) : (!integer(item.lengthMinMm) || !integer(item.lengthMaxMm) || item.lengthMinMm > item.lengthMaxMm || !integer(item.cutStepMm))) throw new Error("자동 추천에는 확인된 길이 범위가 필요합니다.");
      }
    }
    return db;
  }
  function minimums(material) {
    const x = Number(material.x), y = Number(material.y), t = Number(material.t);
    if (![x,y,t].every(positive)) return null;
    return { rawX: (Math.floor(x / 5) + 1) * 5, rawY: (Math.floor(y / 5) + 1) * 5, rawT: Math.ceil(t + 1) };
  }
  function dimensionError(material) {
    const minimum = minimums(material);
    if (!minimum) return "finished";
    if (![material.rawX, material.rawY, material.rawT].every(integer)) return "integer";
    if (material.rawX % 5 || material.rawY % 5) return "step";
    if (material.rawX < minimum.rawX || material.rawY < minimum.rawY || material.rawT < minimum.rawT) return "allowance";
    return "";
  }
  function recommend(db, material) {
    const minimum = minimums(material);
    if (!minimum) return { status: "incomplete" };
    if (!db) return { status: "unavailable" };
    const grade = String(material.grade || "").trim().toUpperCase();
    const candidates = [];
    for (const item of db.records) {
      if (!item.autoRecommend || !item.grades.includes(grade) || !integer(item.thicknessMm) || item.thicknessMm < minimum.rawT) continue;
      let length;
      if (item.kind === "fixed") length = item.lengthMm;
      else {
        length = Math.ceil(Math.max(minimum.rawY, item.lengthMinMm) / 5) * 5;
        while (length <= item.lengthMaxMm && length % item.cutStepMm) length += 5;
        if (length > item.lengthMaxMm) continue;
      }
      if (!integer(length) || length < minimum.rawY || length % 5) continue;
      for (const width of item.widthsMm) {
        if (!integer(width) || width % 5 || width < minimum.rawX) continue;
        candidates.push({ status: "matched", rawX: width, rawY: length, rawT: item.thicknessMm, recordId: item.id, sourceId: item.sourceId, product: item.product, priceReview: Boolean(item.priceReview), heatTreated: Boolean(item.heatTreated), researchedOn: db.researchedOn });
      }
    }
    candidates.sort((a,b) => a.rawX*a.rawY*a.rawT-b.rawX*b.rawY*b.rawT || a.rawT-b.rawT || a.rawX-b.rawX || a.rawY-b.rawY || a.recordId.localeCompare(b.recordId));
    if (candidates.length) return candidates[0];
    // An equipment envelope or published thickness range is not an inventory
    // list. Keep these separately labelled, and use only as quote references
    // when no catalog-listed combination fits. Never call them supplied stock.
    const references = [];
    for (const item of db.records) {
      if (item.kind !== "order-cut" || !item.quoteReference || !item.grades.includes(grade)) continue;
      const rawX = Math.ceil(Math.max(minimum.rawX,item.widthMinMm)/5)*5;
      const rawY = Math.ceil(Math.max(minimum.rawY,item.lengthMinMm)/5)*5;
      const rawT = Math.ceil(Math.max(minimum.rawT,item.thicknessMinMm)/item.thicknessStepMm)*item.thicknessStepMm;
      if (rawX > item.widthMaxMm || rawY > item.lengthMaxMm || rawT > item.thicknessMaxMm) continue;
      references.push({ status:"reference", rawX,rawY,rawT, recordId:item.id,sourceId:item.sourceId,product:item.product,confirmationRequired:true,researchedOn:db.researchedOn });
    }
    references.sort((a,b) => a.rawX*a.rawY*a.rawT-b.rawX*b.rawY*b.rawT || a.rawT-b.rawT || a.rawX-b.rawX || a.rawY-b.rawY || a.recordId.localeCompare(b.recordId));
    if (references.length) return references[0];
    return { status: db.records.some(item => item.grades.includes(grade)) ? "no-match" : "unknown-grade" };
  }
  function identifies(db, material, recordId) {
    if (!db || dimensionError(material)) return false;
    const item = db.records.find(row => row.id === recordId);
    if (item?.kind === "order-cut") return Boolean(item.quoteReference && item.confirmationRequired && item.grades.includes(String(material.grade || "").trim().toUpperCase()) && material.rawX >= item.widthMinMm && material.rawX <= item.widthMaxMm && material.rawY >= item.lengthMinMm && material.rawY <= item.lengthMaxMm && material.rawT >= item.thicknessMinMm && material.rawT <= item.thicknessMaxMm && material.rawT % item.thicknessStepMm === 0);
    if (!item?.autoRecommend || !item.grades.includes(String(material.grade || "").trim().toUpperCase()) || item.thicknessMm !== material.rawT || !item.widthsMm.includes(material.rawX)) return false;
    return item.kind === "fixed" ? item.lengthMm === material.rawY : material.rawY >= item.lengthMinMm && material.rawY <= item.lengthMaxMm && material.rawY % item.cutStepMm === 0;
  }
  const api = { validate, minimums, dimensionError, recommend, identifies };
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  else root.QdmMaterialStock = api;
})(typeof globalThis !== "undefined" ? globalThis : this);
