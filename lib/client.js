window.__ModuleLoader__.load({ id: "dsh-codexlike-projectless", factory: (require) => { var module = { exports: {} }; var exports = module.exports;
"use strict";
var __defProp = Object.defineProperty;
var __getOwnPropDesc = Object.getOwnPropertyDescriptor;
var __getOwnPropNames = Object.getOwnPropertyNames;
var __hasOwnProp = Object.prototype.hasOwnProperty;
var __export = (target, all2) => {
  for (var name2 in all2)
    __defProp(target, name2, { get: all2[name2], enumerable: true });
};
var __copyProps = (to, from, except, desc) => {
  if (from && typeof from === "object" || typeof from === "function") {
    for (let key of __getOwnPropNames(from))
      if (!__hasOwnProp.call(to, key) && key !== except)
        __defProp(to, key, { get: () => from[key], enumerable: !(desc = __getOwnPropDesc(from, key)) || desc.enumerable });
  }
  return to;
};
var __toCommonJS = (mod) => __copyProps(__defProp({}, "__esModule", { value: true }), mod);

// src/client/index.tsx
var index_exports = {};
__export(index_exports, {
  apply: () => apply,
  createAndSendProjectlessSession: () => createAndSendProjectlessSession,
  inject: () => inject,
  name: () => name
});
module.exports = __toCommonJS(index_exports);
var import_react3 = require("react");

// node_modules/fuzzysort/fuzzysort.js
function single(search, target) {
  if (!search || !target) return null;
  let query = getQuery(search);
  if (!isPrepared(target)) target = getPrepared(target);
  if ((query.bitflags & target._bitflags) !== query.bitflags) return null;
  let result = !query.hasSpace && query.lowerCodes.length === 2 ? algorithm2(query, target) : algorithm(query, target);
  return result && materialize(result);
}
function go(search, targets, options) {
  if (targets instanceof SnapshotTargets) return goSnapshot(search, targets, options);
  let key = options?.key;
  let keys = !key && options?.keys;
  let firstTarget = targets[0];
  if (!key && !keys && typeof firstTarget === "object" && firstTarget !== null && !isPrepared(firstTarget)) {
    throw new Error("fuzzysort: key or keys is required when searching object targets");
  }
  if (!search) return all(targets, options);
  let query = getQuery(search);
  if (keys) return goKeys(query, targets, options);
  let searchBitflags = query.bitflags;
  let twoChar = !query.hasSpace && query.lowerCodes.length === 2;
  let threshold = denormalizeScore(options?.threshold ?? 0.5);
  let limit = getLimit(options);
  let scoreFn = options?.scoreFn;
  let resultCount = 0;
  let limited = 0;
  let getter = key && makeGetter(key);
  for (let i = 0; i < targets.length; i++) {
    let obj = targets[i];
    let target = key ? getter === null ? obj[key] : getter(obj) : obj;
    if (!target) continue;
    if (!isPrepared(target)) target = getPrepared(target);
    if ((searchBitflags & target._bitflags) !== searchBitflags) continue;
    let result = twoChar ? algorithm2(query, target) : algorithm(query, target);
    if (result === null) continue;
    let resultScore = result._score;
    if (scoreFn) {
      result = materialize(result, key ? obj : void 0);
      resultScore = scoreFn(result);
      if (!resultScore) continue;
      result._score = resultScore = denormalizeScore(resultScore);
    }
    if (resultScore < threshold) continue;
    let room = resultCount < limit;
    if (room) resultCount++;
    else {
      limited++;
      if (resultScore <= heap.peek()._score) continue;
    }
    if (!scoreFn) result = materialize(result, key ? obj : void 0);
    room ? heap.add(result) : heap.replaceTop(result);
  }
  return finishResults(resultCount, limited);
}
function highlight(result, open = "<b>", close = "</b>", threshold = 0.5) {
  let callback = typeof open === "function" ? open : null;
  let target = result.target;
  if (result._bestKeyScore !== void 0 && normalizeScore(result._score) < normalizeScore(result._bestKeyScore) * threshold) return callback ? [target] : target;
  let raw = result._indexes;
  let indexes = raw === void 0 ? result.indexes : raw.slice(0, raw.len ?? raw.length).sort((a, b) => a - b);
  if (!indexes.length) return callback ? [target] : target;
  let output = callback ? [] : "";
  let lastIndex = 0;
  let matchI = 0;
  for (let i = 0; i < indexes.length; ) {
    let start = indexes[i++];
    let end = start + 1;
    while (indexes[i] === end) {
      i++;
      end++;
    }
    let before = target.slice(lastIndex, start);
    let match = target.slice(start, end);
    if (callback) output.push(before, callback(match, matchI++));
    else output += before + open + match + close;
    lastIndex = end;
  }
  if (callback) output.push(target.slice(lastIndex));
  else output += target.slice(lastIndex);
  return output;
}
function score(result) {
  let value = result.score;
  return value === void 0 ? normalizeScore(result._score) : value;
}
function remap(mappings) {
  for (let char in mappings) {
    remappings[char] = mappings[char];
    if (char.charCodeAt(0) < 128) customAsciiRemappings = true;
  }
  cleanup();
}
function prepare(target) {
  return prepTarget(target);
}
function snapshot(targets, options) {
  return new SnapshotTargets(targets, options);
}
function cleanup() {
  targetCache.clear();
  searchCache.clear();
  heap.clear();
  simpleMatch = [];
  strictMatch = [];
  seen = [];
  seenAt = [];
  changes = [];
  partials = [];
  spaceScores = [];
  partIndexes = [];
  winnerIndexes = [];
  winnerScores = [];
  winnerKeys = [];
  keyTargets = [];
  keyResults = [];
  candidateBitOffsets = [];
  seenGeneration = 0;
}
function goSnapshotValues(search, snapshot3, options, singleChar) {
  let targets = snapshot3._targets;
  let objects = snapshot3._objects;
  let threshold = denormalizeScore(options?.threshold ?? 0.5);
  let limit = getLimit(options);
  let scoreFn = options?.scoreFn;
  let searchLen = search.lowerCodes.length;
  let shortSearch = !search.hasSpace && searchLen <= 3;
  let twoChar = !search.hasSpace && searchLen === 2;
  let rows = snapshot3._candidateRows;
  let rowsLength = snapshot3._candidateLength;
  let matchedRows = snapshot3._rows;
  let matchedCount = 0;
  let resultCount = 0;
  let limited = 0;
  for (let n = 0; n < rowsLength; n++) {
    let i = rows === null ? n : rows[n];
    let target = targets[i];
    if (target === noTarget || (search.bitflags & target._bitflags) !== search.bitflags) continue;
    let targetShort = shortSearch && target.target.length < 65535;
    let cutoff = !scoreFn && threshold === -INF && resultCount >= limit ? heap.peek()._score : -INF;
    let result;
    if (singleChar && targetShort) result = algorithm1(search, target, snapshot3._first, i);
    else if (twoChar && targetShort) {
      let start = snapshot3._offsets[i];
      let end = snapshot3._offsets[i + 1];
      result = algorithm2(search, target, snapshot3._beginnings, start, end, cutoff);
    } else if (twoChar) result = algorithm2(search, target, null, 0, 0, cutoff);
    else if (targetShort) {
      let start = snapshot3._offsets[i];
      let end = snapshot3._offsets[i + 1];
      result = algorithm(search, target, false, false, false, true, snapshot3._beginnings, start, end, cutoff);
    } else result = algorithm(search, target, false, false, false, true, null, 0, 0, cutoff);
    if (result === null) continue;
    matchedRows[matchedCount++] = i;
    if (result === prunedMatch) {
      limited++;
      continue;
    }
    let resultScore = result._score;
    if (scoreFn) {
      result = materialize(result, objects?.[i]);
      resultScore = scoreFn(result);
      if (!resultScore) continue;
      result._score = resultScore = denormalizeScore(resultScore);
    }
    if (resultScore < threshold) continue;
    let room = resultCount < limit;
    if (room) resultCount++;
    else {
      limited++;
      if (resultScore <= heap.peek()._score) continue;
    }
    if (objects && !scoreFn) result = materialize(result, objects[i]);
    room ? heap.add(result) : heap.replaceTop(result);
  }
  snapshot3._matchedRowsLen = matchedCount;
  return finishResults(resultCount, limited, !objects && !scoreFn && materialize);
}
function goSnapshot(search, snapshot3, options) {
  if (options?.key || options?.keys) throw new Error("fuzzysort: key/keys must be provided to snapshot(), not go()");
  snapshot3._finish();
  if (!search) return allSnapshot(snapshot3, options);
  let query = getQuery(search);
  let backtrack = snapshot3._backtrack(query, options);
  if (backtrack) return backtrack;
  snapshot3._beginSearch(query);
  try {
    let results;
    if (snapshot3._mode < 2) {
      let searchLen = query.lowerCodes.length;
      let code = query.lowerCodes[0];
      let singleChar = searchLen === 1 && code >= 97 && code <= 122;
      results = goSnapshotValues(query, snapshot3, options, singleChar);
    } else results = goKeys(query, snapshot3._objects, options, snapshot3);
    snapshot3._endSearch(query);
    snapshot3._remember(query, results, options);
    return results;
  } catch (error) {
    snapshot3._resetSearch();
    throw error;
  }
}
function goKeys(query, objects, options, snapshot3) {
  let indexed = snapshot3 !== void 0;
  let keys = indexed ? null : options.keys;
  let getters = indexed ? null : keys.map(makeGetter);
  let targets = indexed ? snapshot3._targets : null;
  let keysLength = indexed ? snapshot3._keysLength : keys.length;
  let searchBitflags = query.bitflags;
  let hasSpace = query.hasSpace;
  let spaceCount = query.parts.length;
  let threshold = denormalizeScore(options?.threshold ?? 0.5);
  let limit = getLimit(options);
  let searchLen = query.lowerCodes.length;
  let short = indexed && !hasSpace && searchLen <= 3;
  let twoChar = !hasSpace && searchLen === 2;
  let code = query.lowerCodes[0];
  let singleChar = short && searchLen === 1 && code >= 97 && code <= 122;
  let scoreFn = options?.scoreFn;
  let deferMaterialization = indexed && !scoreFn && (limit !== INF || threshold > -INF);
  let rows = indexed ? snapshot3._candidateRows : null;
  let rowsLength = indexed ? snapshot3._candidateLength : objects.length;
  let matchedRows = indexed ? snapshot3._rows : null;
  let matchedCount = 0;
  let resultCount = 0;
  let limited = 0;
  outer: for (let n = 0; n < rowsLength; n++) {
    let i = rows === null ? n : rows[n];
    let row = i * keysLength;
    if (indexed) {
      if ((searchBitflags & snapshot3._bitflags[i]) !== searchBitflags) continue;
    } else {
      let obj = objects[i];
      let keysBitflags = 0;
      for (let k = 0; k < keysLength; k++) {
        let target = getters[k] === null ? obj[keys[k]] : getters[k](obj);
        if (!target) target = noTarget;
        else if (!isPrepared(target)) target = getPrepared(target);
        keyTargets[k] = target;
        keysBitflags |= target._bitflags;
      }
      if ((searchBitflags & keysBitflags) !== searchBitflags) continue;
    }
    if (hasSpace) for (let s = 0; s < spaceCount; s++) {
      spaceScores[s] = winnerScores[s] = -INF;
      winnerKeys[s] = -1;
    }
    for (let k = 0; k < keysLength; k++) {
      let target = indexed ? targets[row + k] : keyTargets[k];
      if (target === noTarget) {
        keyResults[k] = noTarget;
        continue;
      }
      if (hasSpace && indexed) {
        let possible = false;
        for (let s = 0; s < spaceCount; s++) {
          let partBitflags = query.parts[s].bitflags;
          if ((partBitflags & target._bitflags) === partBitflags) {
            possible = true;
            break;
          }
        }
        if (!possible) {
          keyResults[k] = noTarget;
          continue;
        }
      } else if (!hasSpace && (searchBitflags & target._bitflags) !== searchBitflags) {
        keyResults[k] = noTarget;
        continue;
      }
      let match;
      if (indexed) {
        let valueRow = row + k;
        let targetShort = short && target.target.length < 65535;
        if (singleChar && targetShort) match = algorithm1(query, target, snapshot3._first, valueRow);
        else if (twoChar && targetShort) {
          let start = snapshot3._offsets[valueRow];
          let end = snapshot3._offsets[valueRow + 1];
          match = algorithm2(query, target, snapshot3._beginnings, start, end);
        } else if (twoChar) match = algorithm2(query, target);
        else if (targetShort) {
          let start = snapshot3._offsets[valueRow];
          let end = snapshot3._offsets[valueRow + 1];
          match = algorithm(query, target, false, false, false, true, snapshot3._beginnings, start, end);
        } else match = algorithm(query, target, false, hasSpace);
      } else match = twoChar ? algorithm2(query, target) : algorithm(query, target, false, hasSpace);
      if (match === null) {
        keyResults[k] = noTarget;
        continue;
      }
      keyResults[k] = deferMaterialization ? match : materialize(match);
      if (hasSpace) {
        mergePartScores(spaceCount);
        for (let s = 0; s < spaceCount; s++) {
          let partScore = partials[s];
          if (partScore <= winnerScores[s]) continue;
          winnerScores[s] = partScore;
          winnerKeys[s] = k;
          let source = partIndexes[s];
          let winner = winnerIndexes[s] ||= [];
          winner.length = source.length;
          for (let j = 0; j < source.length; j++) winner[j] = source[j];
        }
      }
    }
    if (hasSpace) {
      for (let s = 0; s < spaceCount; s++) if (winnerKeys[s] !== -1) {
        appendIndexes(keyResults[winnerKeys[s]]._indexes, winnerIndexes[s]);
      }
    }
    let resultScore;
    if (hasSpace) {
      resultScore = 0;
      for (let s = 0; s < spaceCount; s++) {
        let partScore = spaceScores[s];
        if (partScore === -INF) continue outer;
        resultScore += partScore;
      }
    } else {
      resultScore = mergeScores(keyResults, keysLength);
      if (resultScore === -INF) continue;
    }
    if (indexed) matchedRows[matchedCount++] = i;
    let result = deferMaterialization ? null : captureKeysResult(keyResults, keysLength, objects[i], resultScore, hasSpace);
    if (scoreFn) {
      resultScore = scoreFn(result);
      if (!resultScore) continue;
      result._score = resultScore = denormalizeScore(resultScore);
    }
    if (resultScore < threshold) continue;
    let room = resultCount < limit;
    if (room) resultCount++;
    else {
      limited++;
      if (resultScore <= heap.peek()._score) continue;
    }
    if (result === null) result = captureKeysResult(keyResults, keysLength, objects[i], resultScore, hasSpace);
    room ? heap.add(result) : heap.replaceTop(result);
  }
  if (indexed) snapshot3._matchedRowsLen = matchedCount;
  return finishResults(resultCount, limited, deferMaterialization && materializeKeys);
}
function allSnapshot(snapshot3, options) {
  let results = [];
  let targets = snapshot3._targets;
  let objects = snapshot3._objects;
  let keysLength = snapshot3._keysLength;
  let total = keysLength === void 0 ? targets.length : objects.length;
  results.total = total;
  let limit = getLimit(options);
  for (let i = 0, length = Math.min(total, limit); i < length; i++) {
    if (keysLength === void 0) {
      results.push(newResult(targets[i].target, -INF, objects?.[i]));
      continue;
    }
    let row = i * keysLength;
    for (let k = 0; k < keysLength; k++) {
      let target = targets[row + k];
      keyResults[k] = target === noTarget ? noTarget : newResult(target.target, -INF);
    }
    results.push(captureKeysResult(keyResults, keysLength, objects[i], -INF));
  }
  return results;
}
function all(targets, options) {
  let results = [];
  results.total = targets.length;
  let limit = getLimit(options);
  let key = options?.key;
  let keys = !key && options?.keys;
  if (keys) {
    let getters = keys.map(makeGetter);
    for (let obj of targets) {
      for (let k = keys.length - 1; k >= 0; k--) {
        let target = getters[k] === null ? obj[keys[k]] : getters[k](obj);
        if (!target) keyResults[k] = noTarget;
        else {
          if (!isPrepared(target)) target = getPrepared(target);
          target._score = -INF;
          target._indexes.len = 0;
          keyResults[k] = target;
        }
      }
      results.push(captureKeysResult(keyResults, keys.length, obj, -INF));
      if (results.length >= limit) break;
    }
    return results;
  }
  let getter = key && makeGetter(key);
  for (let obj of targets) {
    let target = key ? getter === null ? obj[key] : getter(obj) : obj;
    if (target == null) continue;
    if (!isPrepared(target)) target = getPrepared(target);
    if (key) target = newResult(target.target, -INF, obj);
    else {
      target._score = -INF;
      target._indexes.len = 0;
    }
    results.push(target);
    if (results.length >= limit) break;
  }
  return results;
}
function finishResults(length, limited, transform) {
  if (!length) return noResults;
  let results = new Array(length);
  for (let i = length - 1; i >= 0; i--) {
    let result = heap.poll();
    if (transform) result = transform(result);
    if (result instanceof KeysResult && !result._partWinners) markBestKeyScore(result);
    results[i] = result;
  }
  results.total = length + limited;
  return results;
}
function materializeKeys(result) {
  for (let k = 0; k < result.length; k++) if (result[k] !== noTarget) result[k] = materialize(result[k]);
  return result;
}
function algorithm1(search, target, firstTable, row) {
  let matchI = target._targetLower.indexOf(search._lower);
  if (matchI === -1) return null;
  let beginning = firstTable[row * 26 + search.lowerCodes[0] - 97];
  let strict = beginning !== 0;
  if (strict) matchI = beginning - 1;
  let score2 = matchI === 0 ? 0 : -matchI * matchI * 0.2;
  if (!strict) score2 *= 1e3;
  else if (target._beginningsLen > 24) score2 *= (target._beginningsLen - 24) * 10;
  target._score = score2 - target._targetLowerCodes.length + 1;
  target._indexes[0] = matchI;
  target._indexes.len = 1;
  return target;
}
function algorithm2(search, target, beginnings = null, start = 0, end = 0, cutoff = -INF) {
  let targetCodes = target._targetLowerCodes;
  let targetLen = targetCodes.length;
  let firstCode = search.lowerCodes[0];
  let secondCode = search.lowerCodes[1];
  let first = 0;
  while (targetCodes[first] !== firstCode) if (++first >= targetLen) return null;
  let second = first + 1;
  while (targetCodes[second] !== secondCode) if (++second >= targetLen) return null;
  if (cutoff !== -INF && scoreCeiling(2, targetLen) <= cutoff) return prunedMatch;
  if (beginnings === null) {
    beginnings = target._beginnings;
    if (beginnings === null) target._beginnings = beginnings = makeBeginnings(target);
    end = beginnings.length;
  }
  let substringI = target._targetLower.indexOf(search._lower, first);
  let substring = substringI !== -1;
  let low = lowerBound(beginnings, start, end, substringI);
  let substringStart = substring && low < end && beginnings[low] === substringI;
  let strict = substringStart && substringI === first;
  if (!strict) {
    let firstBeginning = start;
    while (firstBeginning < end && beginnings[firstBeginning] < first) firstBeginning++;
    for (let backtracks = 0; firstBeginning < end; ) {
      let strictFirst = beginnings[firstBeginning];
      if (targetCodes[strictFirst] !== firstCode) {
        firstBeginning++;
        continue;
      }
      let consecutive = strictFirst + 1;
      if (targetCodes[consecutive] === secondCode) {
        first = strictFirst;
        second = consecutive;
        strict = true;
        break;
      }
      let secondBeginning = firstBeginning + 1;
      while (secondBeginning < end && beginnings[secondBeginning] <= consecutive) secondBeginning++;
      while (secondBeginning < end && targetCodes[beginnings[secondBeginning]] !== secondCode) secondBeginning++;
      if (secondBeginning < end) {
        first = strictFirst;
        second = beginnings[secondBeginning];
        strict = true;
        break;
      }
      if (++backtracks > 200) break;
      firstBeginning++;
    }
  }
  if (substring && !substringStart) {
    while (low < end && beginnings[low] <= substringI) low++;
    for (; low < end; low++) {
      let index = beginnings[low];
      if (targetCodes[index] === firstCode && targetCodes[index + 1] === secondCode) {
        substringI = index;
        substringStart = true;
        break;
      }
    }
  }
  if (substring && (!strict || substringStart)) {
    first = substringI;
    second = substringI + 1;
  }
  let resultScore = second - first === 1 ? 0 : first - second * 2 - 11;
  if (first) resultScore -= first * first * 0.2;
  if (!strict) resultScore *= 1e3;
  else if (end - start > 24) resultScore *= (end - start - 24) * 10;
  let lengthPenalty = (targetLen - 2) / 2;
  resultScore -= lengthPenalty;
  if (substring) resultScore /= 5;
  if (substringStart) resultScore /= 5;
  resultScore -= lengthPenalty;
  let substringEnd = substring && second === first + 1 && (second + 1 === targetLen || isBeginning(beginnings, start, end, second + 1));
  target._score = substringEnd ? resultScore + Math.min(4, -resultScore / 2) : resultScore;
  target._indexes[0] = first;
  target._indexes[1] = second;
  target._indexes.len = 2;
  return target;
}
function algorithm(search, target, spaces = false, partial = false, changed = false, singleMatch = true, beginnings = null, start = 0, end = 0, cutoff = -INF) {
  if (!spaces && search.hasSpace) return algorithmSpaces(search, target, partial);
  let searchCodes = search.lowerCodes;
  let targetCodes = target._targetLowerCodes;
  let searchLen = searchCodes.length;
  let targetLen = targetCodes.length;
  let searchCode = searchCodes[0];
  let searchI = 0;
  let targetI = 0;
  for (; ; ) {
    if (searchCode === targetCodes[targetI]) {
      simpleMatch[searchI] = targetI;
      if (++searchI === searchLen) break;
      searchCode = searchCodes[searchI];
    }
    if (++targetI >= targetLen) return null;
  }
  if (cutoff !== -INF && searchLen > 1 && scoreCeiling(searchLen, targetLen) <= cutoff) return prunedMatch;
  if (searchLen === 1 && !changed && singleMatch) {
    let matchI;
    let strict2;
    if (target._singleMatchCode === searchCode) {
      matchI = target._singleMatchIndex;
      strict2 = target._singleMatchStrict;
    } else if (target._nextBeginningIndexes !== null) {
      let next2 = target._nextBeginningIndexes;
      targetI = simpleMatch[0] === 0 ? 0 : next2[simpleMatch[0] - 1];
      while (targetI < targetLen && searchCode !== targetCodes[targetI]) targetI = next2[targetI];
      strict2 = targetI < targetLen;
      matchI = strict2 ? targetI : simpleMatch[0];
    } else {
      prepareSingleMatch(target, searchCode, simpleMatch[0]);
      matchI = target._singleMatchIndex;
      strict2 = target._singleMatchStrict;
    }
    let resultScore = matchI === 0 ? 0 : -matchI * matchI * 0.2;
    if (!strict2) resultScore *= 1e3;
    else if (target._beginningsLen > 24) resultScore *= (target._beginningsLen - 24) * 10;
    target._score = resultScore - (targetLen - 1);
    target._indexes[0] = matchI;
    target._indexes.len = 1;
    return target;
  }
  searchI = 0;
  let strict = false;
  let strictLen = 0;
  let next = target._nextBeginningIndexes;
  if (beginnings === null && next === null) next = target._nextBeginningIndexes = makeNextBeginnings(target);
  let beginningLen = beginnings === null ? changed ? 0 : target._beginningsLen : end - start;
  if (!beginningLen) {
    beginningLen = 1;
    for (let i = next[0]; i < targetLen; i = next[i]) beginningLen++;
    if (!changed) target._beginningsLen = beginningLen;
  }
  let substringI = searchLen <= 1 ? -1 : target._targetLower.indexOf(search._lower, simpleMatch[0]);
  let isSubstring = substringI !== -1;
  let substringStart = isSubstring && (substringI === 0 || (beginnings ? isBeginning(beginnings, start, end, substringI) : next[substringI - 1] === substringI));
  if (substringStart && substringI === simpleMatch[0]) strict = true;
  else {
    targetI = simpleMatch[0] === 0 ? 0 : beginnings ? nextBeginning(beginnings, start, end, simpleMatch[0] - 1, targetLen) : next[simpleMatch[0] - 1];
    let backtracks = 0;
    if (targetI !== targetLen) for (; ; ) {
      if (targetI >= targetLen) {
        if (searchI <= 0 || ++backtracks > 200) break;
        searchI--;
        let previous = strictMatch[--strictLen];
        targetI = beginnings ? nextBeginning(beginnings, start, end, previous, targetLen) : next[previous];
      } else if (searchCodes[searchI] === targetCodes[targetI]) {
        strictMatch[strictLen++] = targetI;
        if (++searchI === searchLen) {
          strict = true;
          break;
        }
        targetI++;
      } else targetI = beginnings ? nextBeginning(beginnings, start, end, targetI, targetLen) : next[targetI];
    }
  }
  if (isSubstring && !substringStart) {
    if (beginnings) {
      for (let b = start; b < end; b++) {
        let i = beginnings[b];
        if (i <= substringI) continue;
        let s = 0;
        for (; s < searchLen && searchCodes[s] === targetCodes[i + s]; s++) ;
        if (s === searchLen) {
          substringI = i;
          substringStart = true;
          break;
        }
      }
    } else for (let i = 0; i < next.length; i = next[i]) {
      if (i <= substringI) continue;
      let s = 0;
      for (; s < searchLen && searchCodes[s] === targetCodes[i + s]; s++) ;
      if (s === searchLen) {
        substringI = i;
        substringStart = true;
        break;
      }
    }
  }
  let matches;
  if (!strict) {
    if (isSubstring) for (let i = 0; i < searchLen; i++) simpleMatch[i] = substringI + i;
    matches = simpleMatch;
  } else if (substringStart) {
    for (let i = 0; i < searchLen; i++) simpleMatch[i] = substringI + i;
    matches = simpleMatch;
  } else matches = strictMatch;
  let matchEnd = matches[searchLen - 1] + 1;
  let substringEnd = isSubstring && matchEnd - matches[0] === searchLen && (matchEnd === targetLen || (beginnings ? isBeginning(beginnings, start, end, matchEnd) : next[matchEnd - 1] === matchEnd));
  target._score = calculateScore(matches, searchLen, targetLen, strict, beginningLen, isSubstring, substringStart, substringEnd);
  for (let i = 0; i < searchLen; i++) target._indexes[i] = matches[i];
  target._indexes.len = searchLen;
  return target;
}
function mergePartScores(length) {
  for (let i = 0; i < length; i++) {
    let partial = partials[i];
    let best = spaceScores[i];
    if (partial > -1e3 && best > -INF) best = Math.max(best, (best + partial) / 4);
    spaceScores[i] = Math.max(best, partial);
  }
}
function appendIndexes(indexes, additions) {
  let length = indexes.len;
  outer: for (let i = 0; i < additions.length; i++) {
    let index = additions[i];
    for (let j = 0; j < length; j++) if (indexes[j] === index) continue outer;
    indexes[length++] = index;
  }
  indexes.len = length;
}
function mergeScores(results, length) {
  let total = -INF;
  for (let i = 0; i < length; i++) {
    let score2 = results[i]._score;
    if (score2 > -1e3 && total > -INF) total = Math.max(total, (total + score2) / 4);
    if (score2 > total) total = score2;
  }
  return total;
}
function calculateScore(matches, searchLen, targetLen, strict, beginningLen, substring, substringStart, substringEnd) {
  let score2 = 0;
  let groups = 0;
  for (let i = 1; i < searchLen; i++) if (matches[i] - matches[i - 1] !== 1) {
    score2 -= matches[i];
    groups++;
  }
  let unmatchedDistance = matches[searchLen - 1] - matches[0] - (searchLen - 1);
  score2 -= (12 + unmatchedDistance) * groups;
  if (matches[0] !== 0) score2 -= matches[0] * matches[0] * 0.2;
  if (!strict) score2 *= 1e3;
  else if (beginningLen > 24) score2 *= (beginningLen - 24) * 10;
  let lengthPenalty = (targetLen - searchLen) / 2;
  score2 -= lengthPenalty;
  let substringBonus = 1 + searchLen * searchLen;
  if (substring) score2 /= substringBonus;
  if (substringStart) score2 /= substringBonus;
  score2 -= lengthPenalty;
  return substringEnd ? score2 + Math.min(4, -score2 / 2) : score2;
}
function algorithmSpaces(search, target, partial) {
  let seenLen = 0;
  let generation = ++seenGeneration;
  let score2 = 0;
  let result = null;
  let previousFirst = 0;
  let searches = search.parts;
  let changesLen = 0;
  let matched = false;
  for (let i = 0; i < searches.length; i++) {
    partials[i] = -INF;
    if (partial) (partIndexes[i] ||= []).length = 0;
    result = algorithm(searches[i], target, false, false, changesLen !== 0, false);
    if (result === null) {
      if (partial) continue;
      resetBeginnings(target, changesLen);
      return null;
    }
    matched = true;
    if (i < searches.length - 1) {
      let indexes = result._indexes;
      let consecutive = true;
      for (let j = 0; j < indexes.len - 1; j++) if (indexes[j + 1] - indexes[j] !== 1) {
        consecutive = false;
        break;
      }
      if (consecutive) {
        let beginning = indexes[indexes.len - 1] + 1;
        let previous = target._nextBeginningIndexes[beginning - 1];
        for (let j = beginning - 1; j >= 0 && target._nextBeginningIndexes[j] === previous; j--) {
          target._nextBeginningIndexes[j] = beginning;
          changes[changesLen * 2] = j;
          changes[changesLen * 2 + 1] = previous;
          changesLen++;
        }
      }
    }
    if (partial) {
      let indexes = partIndexes[i];
      indexes.length = result._indexes.len;
      for (let j = 0; j < indexes.length; j++) indexes[j] = result._indexes[j];
    }
    let partScore = result._score / searches.length;
    score2 += partScore;
    partials[i] = partScore;
    if (result._indexes[0] < previousFirst) score2 -= (previousFirst - result._indexes[0]) * 2;
    previousFirst = result._indexes[0];
    if (!partial) for (let j = 0; j < result._indexes.len; j++) {
      let index = result._indexes[j];
      if (seenAt[index] === generation) continue;
      seenAt[index] = generation;
      seen[seenLen++] = index;
    }
  }
  if (partial && !matched) return null;
  resetBeginnings(target, changesLen);
  if (target._bitflags & SPACE_BIT) {
    let spacedResult = algorithm(search, target, true);
    if (spacedResult !== null && spacedResult._score > score2) {
      if (partial) {
        let searchFrom = 0;
        for (let i = 0; i < searches.length; i++) {
          partials[i] = spacedResult._score / searches.length;
          let part = searches[i]._lower;
          let searchI = search._lower.indexOf(part, searchFrom);
          let indexes = partIndexes[i];
          indexes.length = part.length;
          for (let j = 0; j < part.length; j++) indexes[j] = spacedResult._indexes[searchI + j];
          searchFrom = searchI + part.length;
        }
        if (spacedResult._score < GOOD_PART_SCORE) spacedResult._indexes.len = 0;
      }
      return spacedResult;
    }
  }
  if (partial) {
    result = target;
    let targetLower = target._targetLower;
    for (let i = 1; i < searches.length; i++) {
      let previous = partIndexes[i - 1];
      if (!previous.length || !partIndexes[i].length) continue;
      let previousEnd = previous[previous.length - 1] + 1;
      let at = previousEnd;
      let code;
      while ((code = targetLower.charCodeAt(at)) === 32 || code >= 9 && code <= 13) at++;
      let part = searches[i]._lower;
      if (!targetLower.startsWith(part, at)) continue;
      for (let j = previousEnd; j < at; j++) previous.push(j);
      let indexes = partIndexes[i];
      indexes.length = part.length;
      for (let j = 0; j < part.length; j++) indexes[j] = at + j;
    }
    result._indexes.len = 0;
    for (let i = 0; i < searches.length; i++) if (partials[i] * searches.length >= GOOD_PART_SCORE) {
      appendIndexes(result._indexes, partIndexes[i]);
    }
  } else {
    for (let i = 0; i < seenLen; i++) result._indexes[i] = seen[i];
    result._indexes.len = seenLen;
  }
  result._score = score2;
  return result;
}
function resetBeginnings(target, changesLen) {
  for (let i = changesLen - 1; i >= 0; i--) {
    target._nextBeginningIndexes[changes[i * 2]] = changes[i * 2 + 1];
  }
}
var SnapshotTargets = class {
  constructor(targets, options) {
    this._mode = options?.keys ? 2 : options?.key ? 1 : 0;
    this._keys = this._mode === 2 ? options.keys.slice() : [options?.key];
    this._input = targets.slice();
    this._index = 0;
    this._done = false;
    this._error = null;
    this._scheduled = null;
    if (targets.length === 0) this._finish();
    else this._schedule();
  }
  _schedule() {
    if (this._scheduled !== null) return;
    this._scheduled = scheduleTask((deadline) => {
      this._scheduled = null;
      this._run(deadline);
    });
  }
  _cancel() {
    if (this._scheduled !== null) this._scheduled();
    this._scheduled = null;
  }
  _initialize() {
    if (this._targets) return;
    let keysLength = this._mode === 2 ? this._keys.length : 1;
    let valueCount = this._input.length * keysLength;
    let rowCount = this._input.length;
    this._targets = new Array(valueCount);
    this._first = new Uint16Array(valueCount * 26);
    this._offsets = new Uint32Array(valueCount + 1);
    this._buildingBeginnings = [];
    this._rowCount = rowCount;
    this._rowWords = rowCount + 31 >> 5;
    this._rowBits = new Uint32Array(this._rowWords * 32);
    this._rows = new Uint32Array(rowCount);
    this._lastRowsLen = 0;
    this._matchedRowsLen = 0;
    this._lastQuery = null;
    this._candidateRows = null;
    this._candidateLength = rowCount;
    this._history = [];
    if (this._mode) {
      this._objects = this._input;
      this._getters = this._keys.map(makeGetter);
    }
    if (this._mode === 2) {
      this._keysLength = keysLength;
      this._bitflags = new Int32Array(rowCount);
    }
  }
  _run(deadline) {
    if (this._done || this._error) return;
    let end = Date.now() + 4;
    let hasTime = () => deadline && !deadline.didTimeout ? deadline.timeRemaining() > 1 : Date.now() < end;
    try {
      this._initialize();
      do
        this._prepareOne();
      while (this._index < this._input.length && hasTime());
      if (this._index === this._input.length) this._complete();
      else this._schedule();
    } catch (error) {
      this._error = error;
      this._done = true;
    }
  }
  _indexRow(row, bitflags) {
    let flags = bitflags >>> 0;
    let word = row >> 5;
    let mask = 1 << (row & 31);
    let words = this._rowWords;
    let bits = this._rowBits;
    while (flags) {
      let lowest = flags & -flags;
      let bit = 31 - Math.clz32(lowest);
      bits[bit * words + word] |= mask;
      flags = (flags & flags - 1) >>> 0;
    }
  }
  _prepareOne() {
    let i = this._index++;
    let mode = this._mode;
    let obj = this._input[i];
    let keysLength = mode === 2 ? this._keysLength : 1;
    let bitflags = 0;
    for (let k = 0; k < keysLength; k++) {
      let value = mode === 0 ? obj : this._getters[k] === null ? obj[this._keys[k]] : this._getters[k](obj);
      let row = mode === 2 ? i * keysLength + k : i;
      let prepared = this._targets[row] = value ? prepTarget(value) : noTarget;
      if (prepared !== noTarget) indexBeginnings(prepared, this._first, row, this._buildingBeginnings);
      this._offsets[row + 1] = this._buildingBeginnings.length;
      bitflags |= prepared._bitflags;
    }
    if (mode === 2) this._bitflags[i] = bitflags;
    this._indexRow(i, bitflags);
  }
  _complete() {
    this._beginnings = Uint16Array.from(this._buildingBeginnings);
    this._buildingBeginnings = this._input = this._getters = this._keys = null;
    this._done = true;
  }
  _bitOffsets(bitflags) {
    let offsetsLen = 0;
    let words = this._rowWords;
    for (let bit = 0; bit < 32; bit++) if (bitflags & 1 << bit) candidateBitOffsets[offsetsLen++] = bit * words;
    return offsetsLen;
  }
  _matchRows(bitflags, fill = false, stop = INF) {
    let offsetsLen = this._bitOffsets(bitflags);
    if (!offsetsLen) {
      if (fill) {
        this._candidateRows = null;
        this._candidateLength = this._rowCount;
      }
      return this._rowCount;
    }
    let bits = this._rowBits;
    let words = this._rowWords;
    let rowsLen = 0;
    for (let word = 0; word < words; word++) {
      let matches = bits[candidateBitOffsets[0] + word];
      for (let i = 1; i < offsetsLen && matches; i++) matches &= bits[candidateBitOffsets[i] + word];
      if (!fill) {
        rowsLen += bitCount(matches);
        if (rowsLen >= stop) return rowsLen;
        continue;
      }
      while (matches) {
        let lowest = matches & -matches;
        this._rows[rowsLen++] = (word << 5) + 31 - Math.clz32(lowest);
        matches = (matches & matches - 1) >>> 0;
      }
    }
    if (fill) {
      this._candidateRows = this._rows;
      this._candidateLength = rowsLen;
    }
    return rowsLen;
  }
  _beginSearch(query) {
    this._matchedRowsLen = 0;
    let previousQuery = this._lastQuery;
    let previousLength = this._lastRowsLen;
    this._lastQuery = null;
    let bitflags = query.bitflags >>> 0;
    if (previousQuery !== null && query._lower.startsWith(previousQuery)) {
      let staticCount = this._matchRows(bitflags, false, previousLength);
      if (previousLength <= staticCount) {
        this._candidateRows = this._rows;
        this._candidateLength = previousLength;
        return;
      }
    }
    this._matchRows(bitflags, true);
  }
  _endSearch(query) {
    this._lastRowsLen = this._matchedRowsLen;
    this._matchedRowsLen = 0;
    this._lastQuery = query._lower || null;
    this._candidateRows = null;
    this._candidateLength = 0;
  }
  _backtrack(query, options) {
    let history = this._history;
    if (history.length < 2 || options?.scoreFn || options?.threshold !== void 0) return null;
    let limit = getLimit(options);
    if (limit === INF) return null;
    let current = history[history.length - 1];
    let value = query._lower;
    if (current.query === value && current.limit === limit && current.results) return copyResults(current.results);
    if (value.length >= current.query.length || !current.query.startsWith(value)) return null;
    let i = history.length - 2;
    while (i >= 0 && history[i].query.length > value.length) i--;
    let entry = history[i];
    if (!entry || entry.query !== value || entry.limit !== limit) return null;
    history.length = i + 1;
    if (!entry.results) return null;
    this._resetSearch();
    return copyResults(entry.results);
  }
  _remember(query, results, options) {
    let history = this._history;
    let limit = getLimit(options);
    if (options?.scoreFn || options?.threshold !== void 0 || limit === INF || results.length > 256) {
      history.length = 0;
      return;
    }
    let value = query._lower;
    let last = history[history.length - 1];
    if (last && !value.startsWith(last.query)) history.length = 0;
    else if (last?.query === value && last.limit === limit) history.pop();
    history.push({ query: value, limit, results: value.length <= 32 ? copyResults(results) : null });
  }
  _resetSearch() {
    this._lastQuery = null;
    this._lastRowsLen = this._matchedRowsLen = this._candidateLength = 0;
    this._candidateRows = null;
  }
  _finish() {
    if (this._error) throw this._error;
    if (this._done) return;
    this._cancel();
    try {
      this._initialize();
      while (this._index < this._input.length) this._prepareOne();
      this._complete();
    } catch (error) {
      this._error = error;
      this._done = true;
      throw error;
    }
  }
};
function copyResult(result) {
  if (result === noTarget) return noTarget;
  if (result instanceof KeysResult) {
    let copy2 = result.map(copyResult);
    copy2.obj = result.obj;
    copy2._score = result._score;
    if (result._partWinners) copy2._partWinners = true;
    return copy2;
  }
  let copy = materialize(result, result.obj);
  if (result._bestKeyScore !== void 0) copy._bestKeyScore = result._bestKeyScore;
  let indexes = result._indexes;
  copy._indexes = indexes.slice(0, indexes.len ?? indexes.length);
  copy._indexes.len = copy._indexes.length;
  return copy;
}
function copyResults(results) {
  let copies = results.map(copyResult);
  copies.total = results.total;
  return copies;
}
function prepTarget(target) {
  if (isPrepared(target)) target = target.target;
  else if (typeof target === "number") target = "" + target;
  else if (typeof target !== "string") target = "";
  let info = lowerInfo(target);
  return newResult(target, -INF, null, info._lower, info.lowerCodes, info.bitflags);
}
function prepQuery(search) {
  if (typeof search === "number") search = "" + search;
  else if (typeof search !== "string") search = "";
  search = remapChars(search).trim();
  let info = lowerInfoRemapped(search);
  info.bitflags &= ~SPACE_BIT;
  info.parts = info.hasSpace ? [...new Set(info._lower.split(/\s+/))].map(prepQuery) : [];
  return info;
}
function getPrepared(target) {
  if (target.length > 999) return prepTarget(target);
  let prepared = targetCache.get(target);
  if (prepared === void 0) targetCache.set(target, prepared = prepTarget(target));
  return prepared;
}
function getQuery(search) {
  if (search.length > 999) return prepQuery(search);
  let prepared = searchCache.get(search);
  if (prepared === void 0) {
    if (searchCache.size >= 512) searchCache.clear();
    searchCache.set(search, prepared = prepQuery(search));
  }
  return prepared;
}
function scanBeginnings(prepared, visit) {
  let target = remapChars(prepared.target);
  let wasUpper = false;
  let wasAlnum = false;
  let count = 0;
  for (let i = 0; i < target.length; i++) {
    let code = target.charCodeAt(i);
    let upper = code >= 65 && code <= 90;
    let alnum = upper || code >= 97 && code <= 122 || code >= 48 && code <= 57;
    let beginning = upper && !wasUpper || !wasAlnum || !alnum;
    wasUpper = upper;
    wasAlnum = alnum;
    if (beginning) {
      count++;
      visit(i);
    }
  }
  prepared._beginningsLen = count;
}
function indexBeginnings(prepared, firstTable, row, packed) {
  if (prepared.target.length >= 65535) return;
  let target = remapChars(prepared.target);
  let lowerCodes = prepared._targetLowerCodes;
  let offset = row * 26;
  let wasUpper = false;
  let wasAlnum = false;
  let count = 0;
  for (let i = 0; i < target.length; i++) {
    let code = target.charCodeAt(i);
    let upper = code >= 65 && code <= 90;
    let alnum = upper || code >= 97 && code <= 122 || code >= 48 && code <= 57;
    let beginning = upper && !wasUpper || !wasAlnum || !alnum;
    wasUpper = upper;
    wasAlnum = alnum;
    if (!beginning) continue;
    count++;
    packed.push(i);
    code = lowerCodes[i];
    if (code >= 97 && code <= 122) {
      let slot = offset + code - 97;
      if (firstTable[slot] === 0) firstTable[slot] = i + 1;
    }
  }
  prepared._beginningsLen = count;
}
function prepareSingleMatch(prepared, searchCode, fallbackIndex) {
  let matchI = fallbackIndex;
  let strict = false;
  scanBeginnings(prepared, (i) => {
    if (!strict && searchCode === prepared._targetLowerCodes[i]) {
      matchI = i;
      strict = true;
    }
  });
  prepared._singleMatchCode = searchCode;
  prepared._singleMatchIndex = matchI;
  prepared._singleMatchStrict = strict;
}
function makeBeginnings(prepared) {
  let beginnings = [];
  scanBeginnings(prepared, (i) => beginnings.push(i));
  return beginnings;
}
function makeNextBeginnings(prepared) {
  let next = [];
  let fill = 0;
  scanBeginnings(prepared, (i) => {
    for (; fill < i; fill++) next[fill] = i;
  });
  for (; fill < prepared.target.length; fill++) next[fill] = prepared.target.length;
  return next;
}
function remapCharacter(char) {
  let remapped = remappings[char];
  if (remapped !== void 0) return remapped;
  if (char.charCodeAt(0) < 128) return char;
  remapped = char.normalize("NFKD").replace(/[\u0300-\u036f]/g, "");
  return remapped.length === 1 ? remapped : char;
}
function remapChars(value) {
  if (customAsciiRemappings) return value.replace(/[\s\S]/g, remapCharacter);
  return /[^\x00-\x7F]|[\\"`]/.test(value) ? value.replace(/[^\x00-\x7F]|[\\"`]/g, remapCharacter) : value;
}
function lowerInfo(value) {
  return lowerInfoRemapped(remapChars(value));
}
function lowerInfoRemapped(value) {
  let lower = value.toLowerCase();
  let lowerCodes = [];
  let bitflags = 0;
  let hasSpace = false;
  for (let i = 0; i < lower.length; i++) {
    let code = lowerCodes[i] = lower.charCodeAt(i);
    if (code === 32) {
      hasSpace = true;
      bitflags |= SPACE_BIT;
      continue;
    }
    let bit = code >= 97 && code <= 122 ? code - 97 : code >= 48 && code <= 57 ? 26 : code <= 127 ? 30 : 31;
    bitflags |= 1 << bit;
  }
  return { lowerCodes, bitflags, hasSpace, _lower: lower };
}
var Result = class {
  get ["indexes"]() {
    return this._indexes.slice(0, this._indexes.len).sort((a, b) => a - b);
  }
  set ["indexes"](value) {
    this._indexes = value;
  }
  ["highlight"](open, close, threshold) {
    return highlight(this, open, close, threshold);
  }
  get ["score"]() {
    return normalizeScore(this._score);
  }
};
var KeysResult = class extends Array {
  get ["score"]() {
    return normalizeScore(this._score);
  }
};
function newResult(target, score2 = -INF, obj = null, lower = "", lowerCodes = null, bitflags = 0) {
  let result = new Result();
  result.target = target;
  result.obj = obj;
  result._score = score2;
  result._indexes = [];
  result._targetLower = lower;
  result._targetLowerCodes = lowerCodes;
  result._nextBeginningIndexes = null;
  result._beginnings = null;
  result._beginningsLen = 0;
  result._singleMatchCode = result._singleMatchIndex = -1;
  result._singleMatchStrict = false;
  result._bitflags = bitflags;
  return result;
}
function materialize(prepared, obj = null) {
  let result = new Result();
  result.target = prepared.target;
  result.obj = obj;
  result._score = prepared._score;
  result._indexes = prepared._indexes;
  return result;
}
function markBestKeyScore(result) {
  let best = -INF;
  for (let i = 0; i < result.length; i++) if (result[i] !== noTarget && result[i]._score > best) best = result[i]._score;
  for (let i = 0; i < result.length; i++) if (result[i] !== noTarget) result[i]._bestKeyScore = best;
  return result;
}
function captureKeysResult(matches, keysLength, obj, score2, partWinners = false) {
  let result = new KeysResult(keysLength);
  for (let k = 0; k < keysLength; k++) result[k] = matches[k];
  result.obj = obj;
  result._score = score2;
  if (partWinners) result._partWinners = true;
  return result;
}
var normalizeScore = (value) => value === -INF ? 0 : value > 1 ? value : Math.E ** (((-value + 1) ** 0.04307 - 1) * -2);
var denormalizeScore = (value) => value === 0 ? -INF : value > 1 ? value : 1 - Math.pow(Math.log(value) / -2 + 1, 1 / 0.04307);
var GOOD_PART_SCORE = denormalizeScore(0.5);
var isPrepared = (value) => typeof value === "object" && typeof value?._bitflags === "number";
function makeGetter(key) {
  if (typeof key === "function") return key;
  let path = Array.isArray(key) ? key : typeof key === "string" && key.includes(".") ? key.split(".") : null;
  if (path === null) return null;
  return (obj) => {
    if (path !== key) {
      let direct = obj[key];
      if (direct !== void 0) return direct;
    }
    for (let i = 0; obj && i < path.length; i++) obj = obj[path[i]];
    return obj;
  };
}
function scoreCeiling(searchLen, targetLen) {
  let lengthPenalty = (targetLen - searchLen) / 2;
  let bonus = 1 + searchLen * searchLen;
  let score2 = -lengthPenalty - lengthPenalty / (bonus * bonus);
  return score2 + Math.min(4, -score2 / 2);
}
function bitCount(value) {
  value -= value >>> 1 & 1431655765;
  value = (value & 858993459) + (value >>> 2 & 858993459);
  return (value + (value >>> 4) & 252645135) * 16843009 >>> 24;
}
function lowerBound(values, start, end, value) {
  while (start < end) {
    let middle = start + end >> 1;
    if (values[middle] < value) start = middle + 1;
    else end = middle;
  }
  return start;
}
function nextBeginning(indexes, start, end, index, targetLen) {
  let next = lowerBound(indexes, start, end, index + 1);
  return next < end ? indexes[next] : targetLen;
}
function isBeginning(indexes, start, end, index) {
  let found = lowerBound(indexes, start, end, index);
  return found < end && indexes[found] === index;
}
function getLimit(options) {
  return (options?.limit ?? 10) || INF;
}
function scheduleTask(run) {
  let id;
  if (typeof requestIdleCallback === "function") {
    id = requestIdleCallback(run, { timeout: 100 });
    return () => typeof cancelIdleCallback === "function" && cancelIdleCallback(id);
  }
  if (typeof setImmediate === "function") {
    id = setImmediate(run);
    return () => typeof clearImmediate === "function" && clearImmediate(id);
  }
  id = setTimeout(run);
  return () => clearTimeout(id);
}
function createHeap() {
  let items = [];
  let length = 0;
  function down() {
    let index = 0;
    let item = items[0];
    for (let child = 1; child < length; child = 1 + index * 2) {
      let right = child + 1;
      index = right < length && items[right]._score < items[child]._score ? right : child;
      items[index - 1 >> 1] = items[index];
    }
    for (let parent = index - 1 >> 1; index > 0 && item._score < items[parent]._score; parent = (index = parent) - 1 >> 1) {
      items[index] = items[parent];
    }
    items[index] = item;
  }
  return {
    add(item) {
      let index = length++;
      for (let parent = index - 1 >> 1; index > 0 && item._score < items[parent]._score; parent = (index = parent) - 1 >> 1) {
        items[index] = items[parent];
      }
      items[index] = item;
    },
    poll() {
      if (!length) return;
      let root = items[0];
      let last = items[--length];
      items[length] = void 0;
      if (length) {
        items[0] = last;
        down();
      }
      return root;
    },
    peek() {
      return length ? items[0] : void 0;
    },
    replaceTop(item) {
      items[0] = item;
      down();
    },
    clear() {
      items.length = length = 0;
    }
  };
}
var INF = Infinity;
var SPACE_BIT = 1 << 27;
var noResults = [];
noResults.total = 0;
var targetCache = /* @__PURE__ */ new Map();
var searchCache = /* @__PURE__ */ new Map();
var simpleMatch = [];
var strictMatch = [];
var seen = [];
var seenAt = [];
var changes = [];
var partials = [];
var spaceScores = [];
var partIndexes = [];
var winnerIndexes = [];
var winnerScores = [];
var winnerKeys = [];
var keyTargets = [];
var keyResults = [];
var candidateBitOffsets = [];
var seenGeneration = 0;
var remappings = {};
var remapFrom = '\\"`\u2018\u2019\u201A\u201B\u201C\u201D\u201E\u201F\xAB\xBB\u2039\u203A\u2010\u2013\u2014\u2212\u2044\u2215\u2026\xF8\xD8\u0142\u0141\u0111\u0110\xF0\xD0\u0131\u0127\u0126\u0167\u0166';
var remapTo = "/''''''''''''''----//.oOlLdDdDihHtT";
for (let i = 0; i < remapFrom.length; i++) remappings[remapFrom[i]] = remapTo[i];
var customAsciiRemappings = false;
var heap = createHeap();
var noTarget = prepTarget("");
var prunedMatch = {};
var fuzzysort_default = { single, go, highlight, score, remap, prepare, snapshot, cleanup };

// node_modules/@deepseek-ai/dsh-util-text-search/lib/index.js
var FUZZY_PREFIX = 4;
var FUZZY_SUBSTRING = 3;
var FUZZY_SUBSEQUENCE = 2;
var SUBSTRING = 1;
var WORD_CHAR = /[\p{L}\p{N}]/u;
var UPPER = new RegExp("\\p{Lu}", "u");
var LOWER = new RegExp("\\p{Ll}", "u");
var UNSPACED = /[\p{scx=Han}\p{scx=Hira}\p{scx=Kana}\p{scx=Hang}]/u;
function codePointAt(text, index) {
  return String.fromCodePoint(text.codePointAt(index));
}
function codePointBefore(text, index) {
  const low = text.charCodeAt(index - 1);
  return codePointAt(text, low >= 56320 && low <= 57343 && index >= 2 ? index - 2 : index - 1);
}
function wordStart(text, index) {
  if (index === 0) return true;
  const char = codePointAt(text, index);
  const previous = codePointBefore(text, index);
  return !WORD_CHAR.test(previous) || UNSPACED.test(char) || UPPER.test(char) && LOWER.test(previous);
}
var PRINTABLE_ASCII = /^[\x20-\x7e]*$/;
var DIACRITIC = /[\u0300-\u036f]/gu;
var STROKED = {
  "\xF8": "o",
  "\xD8": "O",
  "\u0142": "l",
  "\u0141": "L",
  "\u0111": "d",
  "\u0110": "D",
  "\xF0": "d",
  "\xD0": "D",
  "\u0131": "i",
  "\u0127": "h",
  "\u0126": "H",
  "\u0167": "t",
  "\u0166": "T"
};
var STROKED_CHAR = /[øØłŁđĐðÐıħĦŧŦ]/gu;
function strip(value) {
  if (PRINTABLE_ASCII.test(value)) return value;
  return value.normalize("NFKD").replace(DIACRITIC, "").normalize("NFKC").replace(STROKED_CHAR, (char) => STROKED[char]);
}
function fold(value) {
  return strip(value).toLowerCase();
}
function prepareKeys(keys, reuse, into) {
  return {
    fuzzy: (keys.fuzzy ?? []).flatMap((value) => {
      if (value === void 0 || value === "") return [];
      let name2 = into.fuzzy.get(value) ?? reuse?.fuzzy.get(value);
      if (name2 === void 0) {
        const stripped = strip(value);
        name2 = {
          stripped,
          folded: stripped.toLowerCase(),
          starts: void 0,
          tails: /* @__PURE__ */ new Map()
        };
      }
      into.fuzzy.set(value, name2);
      return [name2];
    }),
    substring: (keys.substring ?? []).flatMap((value) => {
      if (value === void 0 || value === "") return [];
      const folded = into.substring.get(value) ?? reuse?.substring.get(value) ?? fold(value);
      into.substring.set(value, folded);
      return [folded];
    })
  };
}
function build(items, keys, reuse) {
  const preparations = {
    fuzzy: /* @__PURE__ */ new Map(),
    substring: /* @__PURE__ */ new Map()
  };
  return {
    keys: items.map((item) => prepareKeys(keys(item), reuse, preparations)),
    preparations
  };
}
function inOrder(term, text) {
  let at = 0;
  for (const char of term) {
    at = text.indexOf(char, at);
    if (at === -1) return false;
    at += char.length;
  }
  return true;
}
function fuzzyNameScore(term, name2) {
  if (!inOrder(term.folded, name2.folded)) return void 0;
  if (name2.starts === void 0) {
    const starts = [];
    let index = 0;
    for (const char of name2.stripped) {
      if (wordStart(name2.stripped, index)) starts.push(index);
      index += char.length;
    }
    name2.starts = starts;
  }
  const first = codePointAt(term.stripped, 0).toLowerCase();
  let best;
  for (const start of name2.starts) {
    if (codePointAt(name2.stripped, start).toLowerCase() !== first) continue;
    let tail = name2.tails.get(start);
    if (tail === void 0) {
      tail = fuzzysort_default.prepare(name2.stripped.slice(start));
      name2.tails.set(start, tail);
    }
    const result = fuzzysort_default.single(term.stripped, tail);
    if (result !== null && wordStart(name2.stripped, start + result.indexes[0])) best = best === void 0 ? result.score : Math.max(best, result.score);
  }
  return best;
}
function termScore(term, keys) {
  let best;
  const take = (score2) => {
    best = best === void 0 ? score2 : Math.max(best, score2);
  };
  for (const name2 of keys.fuzzy) {
    const at = name2.folded.indexOf(term.folded);
    if (at === 0) take(FUZZY_PREFIX);
    else if (at > 0) take(FUZZY_SUBSTRING);
    else {
      const score2 = fuzzyNameScore(term, name2);
      if (score2 !== void 0) take(FUZZY_SUBSEQUENCE + Math.min(score2, 0.99));
    }
  }
  for (const text of keys.substring) if (text.includes(term.folded)) take(SUBSTRING);
  return best;
}
var TextSearchIndex = class TextSearchIndex2 {
  #items;
  #keys;
  #preparations;
  /**
  * Prepare every key of every item.
  * @param items - candidates in their display order, which ties keep.
  * @param keys - the search text of one item, called once per item here.
  */
  constructor(items, keys) {
    const built = build(items, keys, void 0);
    this.#items = items;
    this.#keys = built.keys;
    this.#preparations = built.preparations;
  }
  /**
  * Build the index of a changed list. Items added, removed, reordered, or
  * changed are all expressed by the complete new list; a key string that this
  * index already prepared is reused instead of prepared again, and strings no
  * item uses any more are not carried over. This index stays valid.
  * @param items - the complete new list in display order.
  * @param keys - the search text of one item, called once per item here.
  * @returns a new index over `items`.
  */
  update(items, keys) {
    const next = new TextSearchIndex2([], keys);
    const built = build(items, keys, this.#preparations);
    next.#items = items;
    next.#keys = built.keys;
    next.#preparations = built.preparations;
    return next;
  }
  /**
  * Filter and rank the indexed items by a query.
  * @param query - the user's search text.
  * @returns the build list itself when the query is blank or holds only
  * combining marks; otherwise the items matching every query term, best total
  * score first and build order on ties.
  */
  search(query) {
    const terms = query.trim().split(/\s+/u).map((term) => ({
      stripped: strip(term),
      folded: fold(term)
    })).filter((term) => term.folded !== "");
    if (terms.length === 0) return this.#items;
    const ranked = [];
    this.#keys.forEach((itemKeys, index) => {
      let score2 = 0;
      for (const term of terms) {
        const hit = termScore(term, itemKeys);
        if (hit === void 0) return;
        score2 += hit;
      }
      ranked.push({
        index,
        score: score2
      });
    });
    ranked.sort((left, right) => right.score - left.score || left.index - right.index);
    return ranked.map((entry) => this.#items[entry.index]);
  }
};

// src/client/index.tsx
var import_dsh_client_ui_primitives3 = require("@deepseek-ai/dsh-client-ui-primitives");

// src/shared/rpc.ts
var PROJECTLESS_RPC_CHANNEL = "/api";
var PROJECTLESS_RPC_PREFIX = "dsh-codexlike-projectless";
function projectlessEndpoint(endpoint) {
  return `${PROJECTLESS_RPC_PREFIX}/${endpoint}`;
}

// src/client/session.ts
var MAIN_VIEW_SOURCE = "mainView";
function isCurrentSession(sessions, sessionId) {
  return (sessions.byId[sessionId]?.retainedBy?.[MAIN_VIEW_SOURCE] ?? 0) > 0;
}
var PROJECTLESS_ENTRY_ID = "::dsh-codexlike-projectless";
function rpcValue(result, label) {
  if (!result.ok) throw new Error(result.error?.message ?? `${label} failed`);
  return result.value;
}
function expectPathObject(value, key, label) {
  if (typeof value !== "object" || value === null || typeof value[key] !== "string") {
    throw new Error(`${label} returned an invalid directory response`);
  }
  return value[key];
}
async function requestProjectlessRoot(rpc) {
  return (await requestProjectlessSettings(rpc)).root;
}
async function requestProjectlessSettings(rpc) {
  const value = rpcValue(await rpc.call(PROJECTLESS_RPC_CHANNEL, projectlessEndpoint("get-root"), {}), "projectless session Host");
  return {
    root: expectPathObject(value, "root", "projectless session Host"),
    diagnosticsEnabled: typeof value === "object" && value !== null && "diagnosticsEnabled" in value && value.diagnosticsEnabled === true
  };
}

// src/client/locales.ts
var PROJECTLESS_LOCALE_NS = "dsh-codexlike-projectless";
var zh = {
  "picker.search": "\u641C\u7D22\u5DE5\u4F5C\u533A",
  "picker.empty": "\u6CA1\u6709\u5339\u914D\u7684\u5DE5\u4F5C\u533A",
  "transfer.title": "\u76EE\u6807\u5DF2\u6709\u8349\u7A3F",
  "transfer.warning": "\u66FF\u6362\u4F1A\u6E05\u9664\u76EE\u6807\u8349\u7A3F\u7684\u6B63\u6587\u548C\u9644\u4EF6\u3002",
  "transfer.cancel": "\u53D6\u6D88",
  "transfer.replace": "\u66FF\u6362\u5E76\u5207\u6362",
  "picker.projectless": "\u65E0\u9879\u76EE",
  "transfer.failed": "\u5207\u6362\u5931\u8D25\u3002\u8BF7\u68C0\u67E5\u76EE\u6807\u9879\u76EE\u7684\u6A21\u578B\u3001\u6743\u9650\u548C\u9644\u4EF6\u72B6\u6001\u3002",
  "progress.failed": "\u9996\u53D1\u5931\u8D25\uFF0C\u8349\u7A3F\u5DF2\u4FDD\u7559\u3002",
  "progress.attachment": "\u9644\u4EF6\u5206\u6790",
  "progress.model": "\u8BF7\u5148\u9009\u62E9\u53EF\u7528\u6A21\u578B\uFF0C\u8349\u7A3F\u5DF2\u4FDD\u7559\u3002",
  "progress.busy": "\u9996\u6B21\u53D1\u9001\u4ECD\u5728\u5904\u7406\u6216\u7ED3\u679C\u5C1A\u672A\u786E\u8BA4\uFF0C\u8BF7\u52FF\u91CD\u590D\u53D1\u9001\u3002",
  "progress.unknown": "\u53D1\u9001\u7ED3\u679C\u5C1A\u672A\u786E\u8BA4\u3002\u53EF\u6253\u5F00\u4F1A\u8BDD\u67E5\u770B\u5F53\u524D\u72B6\u6001\u3002",
  "progress.commit": "\u91CD\u8BD5\u786E\u8BA4\u76EE\u5F55\u5F52\u5C5E",
  "progress.view": "\u67E5\u770B\u4F1A\u8BDD",
  "progress.retry": "\u91CD\u8BD5\u6E05\u7406",
  "progress.cleanup": "\u7B49\u5F85\u6E05\u7406\u9996\u53D1\u8D44\u6E90\u2026",
  "progress.pending": "\u6B63\u5728\u786E\u8BA4\u9996\u6761\u6D88\u606F\u662F\u5426\u5DF2\u63A5\u6536\u2026",
  "progress.send": "\u6B63\u5728\u786E\u8BA4\u53D1\u9001\u2026",
  "progress.upload": "\u6B63\u5728\u4E0A\u4F20\u9644\u4EF6\u2026",
  "progress.create": "\u6B63\u5728\u51C6\u5907\u4F1A\u8BDD\u2026",
  "progress.title": "\u6B63\u5728\u751F\u6210\u4E3B\u9898\u2026",
  "entry.new": "\u5207\u6362\u81F3\u65E0\u9879\u76EE",
  "settings.title": "\u65E0\u9879\u76EE\u4F1A\u8BDD",
  "settings.root": "\u5DE5\u4F5C\u533A\u6839\u76EE\u5F55",
  "settings.browse": "\u6D4F\u89C8\u2026",
  "settings.save": "\u4FDD\u5B58",
  "settings.active": "\u5F53\u524D\u751F\u6548\u8DEF\u5F84",
  "settings.saved": "\u5DF2\u4FDD\u5B58\uFF0C\u4E4B\u540E\u9996\u6B21\u53D1\u9001\u7684\u65B0\u4F1A\u8BDD\u4F7F\u7528\u6B64\u8DEF\u5F84\u3002",
  "picker.addWorkspace": "\u6DFB\u52A0\u5DE5\u4F5C\u533A\u2026",
  "modal.createFailed": "\u65E0\u6CD5\u521B\u5EFA\u65E0\u5DE5\u4F5C\u533A\u4F1A\u8BDD",
  "modal.close": "\u77E5\u9053\u4E86"
};
var en = {
  "picker.search": "Search workspaces",
  "picker.empty": "No matching workspace",
  "transfer.title": "Replace existing draft?",
  "transfer.warning": "This clears the text and attachments in the destination draft.",
  "transfer.cancel": "Cancel",
  "transfer.replace": "Replace and switch",
  "picker.projectless": "No project",
  "transfer.failed": "Could not switch. Check the destination model, permissions and attachments.",
  "progress.failed": "Could not send. Your draft is still here.",
  "progress.attachment": "Review attachments",
  "progress.model": "Select an available model. Your draft is still here.",
  "progress.busy": "The first send is still pending. Please wait for confirmation.",
  "progress.unknown": "Delivery unconfirmed. Open the session to check its status.",
  "progress.commit": "Retry directory confirmation",
  "progress.view": "View session",
  "progress.retry": "Retry cleanup",
  "progress.cleanup": "Cleanup pending\u2026",
  "progress.pending": "Checking if the message was received\u2026",
  "progress.send": "Confirming delivery\u2026",
  "progress.upload": "Uploading attachments\u2026",
  "progress.create": "Preparing the session\u2026",
  "progress.title": "Generating a title\u2026",
  "entry.new": "Switch to no project",
  "settings.title": "Projectless sessions",
  "settings.root": "Workspace root directory",
  "settings.browse": "Browse\u2026",
  "settings.save": "Save",
  "settings.active": "Active directory",
  "settings.saved": "Saved. New sessions use this directory on first send.",
  "picker.addWorkspace": "Add workspace\u2026",
  "modal.createFailed": "Could not create session without workspace",
  "modal.close": "Got it"
};
var projectlessLocales = {
  zh,
  en
};

// src/shared/diagnostics.ts
var noDiagnostics = () => {
};
function diagnosticErrorCode(error) {
  if (typeof error === "object" && error !== null && "code" in error && typeof error.code === "string") {
    return error.code.slice(0, 80);
  }
  return error instanceof Error ? error.name : "UnknownError";
}

// src/client/first-prompt.ts
var RollbackIncompleteError = class extends Error {
  constructor(retryCleanup, cause) {
    super("\u9996\u53D1\u8D44\u6E90\u5C1A\u672A\u6E05\u7406\u3002\u6E05\u7406\u5B8C\u6210\u540E\u53EF\u4EE5\u91CD\u65B0\u53D1\u9001\u3002", { cause });
    this.retryCleanup = retryCleanup;
  }
};
function recoverableCleanup(steps) {
  let next = 0;
  let running;
  return () => running ??= (async () => {
    while (next < steps.length) {
      await steps[next]();
      next++;
    }
  })().finally(() => {
    running = void 0;
  });
}
async function createAndSendProjectlessSession(host, sessions, input, services, diagnostics = noDiagnostics) {
  services.signal?.throwIfAborted();
  diagnostics("title.preparation.started");
  const title = await services.prepareTitle(input);
  services.signal?.throwIfAborted();
  diagnostics("title.preparation.finished");
  let path;
  const sessionId = title.sessionId;
  let creating = false;
  let conflictingId = false;
  const verifyBlank = async () => {
    const row = await host.lookup(sessionId);
    if (conflictingId || !row || row.sessionId !== sessionId || row.cwd !== path || row.blank !== true || row.running || sessions.list.getSnapshot().byId[sessionId]?.blank === false) {
      throw new Error("\u65E0\u6CD5\u786E\u8BA4\u7A7A\u767D\u4F1A\u8BDD\u53CA\u5176\u5DE5\u4F5C\u76EE\u5F55\uFF0C\u5DF2\u4FDD\u7559\u8D44\u6E90\u548C\u8349\u7A3F\u3002");
    }
  };
  const rollback = recoverableCleanup([
    async () => {
      if (!creating) return;
      await verifyBlank();
      await services.verifyOwnership(title);
      await host.archiveSession(sessionId);
    },
    () => services.removeDirectory(title),
    async () => {
      diagnostics("session.abandoned");
    }
  ]);
  const tryRollback = async () => {
    try {
      await rollback();
    } catch (error) {
      diagnostics("session.rollback.failed", { code: diagnosticErrorCode(error) });
      throw new RollbackIncompleteError(rollback, error);
    }
  };
  try {
    path = await services.provisionDirectory(title);
    services.signal?.throwIfAborted();
    diagnostics("session.creation.started", { sessionId });
    creating = true;
    try {
      conflictingId = await services.createSession(path, title) !== sessionId;
    } catch (error) {
      const code = error?.rpcError?.code;
      if (code === "gateway/bad-request" || code === "agent-preset/not-found") {
        creating = false;
        throw error;
      }
    }
    await verifyBlank();
    services.signal?.throwIfAborted();
    diagnostics("session.created", { sessionId });
    await services.bindPreparedTitle(sessionId, title);
    await services.verifyOwnership(title);
    services.signal?.throwIfAborted();
  } catch (error) {
    diagnostics("session.creation.failed", { code: diagnosticErrorCode(error) });
    await tryRollback();
    throw error;
  }
  const receipt = { sessionId, path };
  let acceptance;
  try {
    acceptance = await services.send(sessionId, input);
  } catch (error) {
    acceptance = "unknown";
    services.onError(error);
  }
  diagnostics(`prompt.${acceptance}`, { sessionId });
  if (acceptance === "rejected") {
    await tryRollback();
    return { acceptance };
  }
  const finish = recoverableCleanup([() => services.commitDirectory(title)]);
  let opened = false;
  const accept = () => {
    if (opened) return finish;
    opened = true;
    try {
      if (services.isCurrentTarget()) {
        sessions.open(receipt.sessionId);
        diagnostics("session.opened", { sessionId });
      }
    } catch (error) {
      diagnostics("client.failed", { sessionId, code: diagnosticErrorCode(error) });
      services.onError(error);
    }
    return finish;
  };
  return { receipt, acceptance, accept };
}

// src/client/selection.ts
var SELECTION_KEY = "dsh-codexlike-projectless.selected-workspace";
function decodeSelection(value) {
  if (value === null) return { kind: "unset" };
  if (value === "") return { kind: "projectless" };
  try {
    const saved = JSON.parse(value);
    if (saved.kind === "projectless") return saved;
    if (saved.kind === "project" && typeof saved.workspaceId === "string") return saved;
  } catch {
  }
  return { kind: "project", workspaceId: value };
}
function createDraftCache() {
  const latest = /* @__PURE__ */ new Map();
  return {
    remember(key, id) {
      latest.set(key, id);
    },
    find(key) {
      return latest.get(key);
    },
    remove(id) {
      for (const [key, value] of latest) if (value === id) latest.delete(key);
    }
  };
}

// src/client/transfer.ts
function snapshot2(editor) {
  if (!["plain", "claimed"].includes(editor.snapshot.phase)) throw new Error("\u8349\u7A3F\u5DF2\u9501\u5B9A");
  return { draft: editor.draftSnapshot, ids: [...editor.snapshot.attachmentIds] };
}
function replace(editor, { draft, ids }) {
  for (const id of editor.snapshot.attachmentIds) {
    if (!editor.removeAttachment(id)) throw new Error("\u65E0\u6CD5\u79FB\u9664\u9644\u4EF6");
  }
  if (!editor.addAttachments(ids)) throw new Error("\u65E0\u6CD5\u8F6C\u79FB\u9644\u4EF6");
  editor.setDraft(draft);
}
async function transferDraft(conversation, from, to, confirm, check, controls, open) {
  if (from === to) return;
  const source = conversation.input.shell(from);
  const destination = conversation.input.shell(to);
  const a = snapshot2(source);
  const b = snapshot2(destination);
  const before = JSON.stringify([a, b]);
  const all2 = [...a.ids, ...b.ids];
  if (new Set(all2).size !== all2.length || all2.some((id) => !conversation.draftAttachments.has(id))) {
    throw new Error("\u9644\u4EF6\u5F52\u5C5E\u4E0D\u660E\u786E\uFF0C\u5DF2\u4FDD\u7559\u4E24\u4E2A\u8349\u7A3F");
  }
  if ((b.draft.text || b.draft.references.length || b.draft.quotes?.length || b.ids.length) && !await confirm()) return;
  const unchanged = () => {
    check();
    if (before !== JSON.stringify([snapshot2(source), snapshot2(destination)])) {
      throw new Error("\u8349\u7A3F\u5DF2\u53D8\u5316\uFF0C\u8BF7\u91CD\u65B0\u5207\u6362");
    }
  };
  unchanged();
  let rebound = false;
  let editing = false;
  try {
    const finishControls = await controls(false);
    unchanged();
    if (a.ids.length) {
      rebound = true;
      conversation.rebindDraftFiles(to, a.ids, true);
      await Promise.all(a.ids.map((id) => conversation.fileUploadOperations.get(id)?.done));
      unchanged();
      const expected = to.startsWith("projectless-draft-") ? "projectless-pending" : "ready";
      if (a.ids.some((id) => conversation.fileUploads.getSnapshot()[id]?.status !== expected)) {
        throw new Error("\u9644\u4EF6\u8F6C\u79FB\u5931\u8D25\uFF0C\u8BF7\u91CD\u8BD5");
      }
    }
    if (finishControls) {
      await finishControls();
      unchanged();
    }
    editing = true;
    replace(destination, a);
    replace(source, { draft: { text: "", references: [] }, ids: [] });
    open();
  } catch (error) {
    if (editing) {
      replace(source, a);
      replace(destination, b);
    }
    if (rebound) conversation.rebindDraftFiles(from, a.ids, true);
    await controls(true);
    throw error;
  }
  for (const id of b.ids) conversation.releaseDraftAttachment(id);
  requestAnimationFrame(() => destination.focus());
}

// src/client/model.ts
function requireCatalogSelection(catalog, selection) {
  if (!selection) throw new Error("\u8BF7\u5148\u9009\u62E9\u53EF\u7528\u6A21\u578B");
  const model = catalog.groups.find((group) => group.id === selection.provider)?.models.find((model2) => model2.id === selection.model);
  if (!catalog.routableProviders.includes(selection.provider) || model === void 0) throw new Error("\u6240\u9009\u6A21\u578B\u76EE\u5F55\u4E0D\u53EF\u7528\uFF0C\u8BF7\u6062\u590D\u8FDE\u63A5\u6216\u91CD\u65B0\u9009\u62E9\u6A21\u578B\u3002");
  if (selection.reasoningEffort !== void 0 && !model.reasoning?.efforts.some((effort) => effort.id === selection.reasoningEffort)) throw new Error("\u6240\u9009\u6A21\u578B\u4E0D\u652F\u6301\u5F53\u524D\u63A8\u7406\u5F3A\u5EA6\uFF0C\u8BF7\u91CD\u65B0\u9009\u62E9\u3002");
}
function draftSelection(catalog, selected) {
  if (selected) {
    if (!catalog) throw new Error("\u65E0\u6CD5\u786E\u8BA4\u5DF2\u9009\u6A21\u578B");
    requireCatalogSelection(catalog, selected);
    return selected;
  }
  if (!catalog) return;
  try {
    requireCatalogSelection(catalog, catalog.default);
    return catalog.default;
  } catch {
    return void 0;
  }
}

// src/client/draft.ts
function installProjectlessDrafts(ctx, host, diagnostics, onError, adapter) {
  const t = ctx.locale?.bind(PROJECTLESS_LOCALE_NS) ?? ((key) => zh[key]);
  const sessions = ctx.sessions;
  if (typeof sessions.createProjectlessDraft !== "function") {
    throw new Error("\u65E0\u9879\u76EE\u8FD0\u884C\u65F6\u9002\u914D\u5C1A\u672A\u5C31\u7EEA");
  }
  const conversation = ctx.conversation;
  const rpc = ctx.connection.rpc;
  const drafts = /* @__PURE__ */ new Map();
  const cache = createDraftCache();
  const held = /* @__PURE__ */ new Map();
  let disposed = false;
  const lifetime = new AbortController();
  let initialized = false;
  let navigationQueue = Promise.resolve();
  const schedule = (action) => {
    const result = navigationQueue.then(action);
    navigationQueue = result.then(() => {
    }, () => {
    });
    return result;
  };
  let editorUse = 0;
  let selection;
  try {
    selection = decodeSelection(localStorage.getItem(SELECTION_KEY));
  } catch {
    selection = { kind: "unset" };
  }
  const readSelection = () => {
    return selection.kind === "project" ? selection.workspaceId : void 0;
  };
  const select = (workspaceId) => {
    selection = workspaceId === void 0 ? { kind: "projectless" } : { kind: "project", workspaceId };
    try {
      localStorage.setItem(SELECTION_KEY, JSON.stringify(selection));
    } catch {
    }
  };
  const keyOf = (workspaceId) => workspaceId ?? "::dsh-codexlike-projectless";
  const currentId = () => {
    const snapshot3 = sessions.list.getSnapshot();
    return snapshot3.ids.find((id) => isCurrentSession(snapshot3, id));
  };
  const workspaceOf = (id) => ctx.workspaces.list.getSnapshot().items.find((item) => item.sessionIds.includes(id))?.workspaceId;
  const isProjectlessSession = (id) => drafts.has(id) || sessions.list.getSnapshot().byId[id] !== void 0 && ctx.workspaces.list.getSnapshot().phase === "ready" && workspaceOf(id) === void 0;
  const rememberBlank = (id, workspaceId) => {
    cache.remember(keyOf(workspaceId), id);
    const draft = drafts.get(id);
    if (draft) draft.lastUsed = ++editorUse;
    if (!held.has(id)) held.set(id, sessions.retain(id, { source: "controllerOperation" }));
  };
  const nativeCall = async (namespace, method, ...args) => {
    const remote = ctx.remote;
    const action = remote[namespace]?.[method];
    if (action === void 0) throw new Error(`Native ${namespace}/${method} is unavailable`);
    const result = await action(...args);
    if (!result.ok) throw new Error(`${result.error.code}: ${result.error.message}`);
    return result.value;
  };
  const pluginCall = async (endpoint, payload, signal) => {
    const result = await rpc.call(PROJECTLESS_RPC_CHANNEL, projectlessEndpoint(endpoint), payload, signal);
    if (!result.ok) throw new Error(result.error.message);
    return result.value;
  };
  const createDraft = async (requestedPreset) => {
    let model;
    try {
      const catalog = await nativeCall("models", "catalog");
      model = draftSelection(catalog);
    } catch {
    }
    const presets = await nativeCall("agentPresets", "list");
    const permissions = await nativeCall("permissionPresets", "catalog");
    if (disposed) throw new Error("Projectless plugin unloaded");
    const preset = requestedPreset ?? presets.presets.find((item) => item.isDefault)?.id;
    const draft = {
      ...model ? { model } : {},
      permission: permissions.defaultPreset,
      ...preset === void 0 ? {} : { preset },
      plan: false,
      phase: "editing",
      lastUsed: 0
    };
    const id = sessions.createProjectlessDraft({
      modelSelection: model ? { next: model } : {},
      permissions: { currentValue: draft.permission },
      agentPreset: preset,
      plan: { active: false },
      inbox: { "next-turn": [], "next-step": [] }
    });
    drafts.set(id, draft);
    rememberBlank(id);
    return id;
  };
  const openEditor = async (workspaceId, options) => {
    const previous = currentId();
    if (previous !== void 0 && sessions.list.getSnapshot().byId[previous]?.blank) {
      rememberBlank(previous, isProjectlessSession(previous) ? void 0 : workspaceOf(previous));
    }
    if (workspaceId === void 0) {
      const snapshot3 = sessions.list.getSnapshot();
      const target2 = [...drafts].filter(([id, draft]) => {
        const summary = snapshot3.byId[id];
        const preset = summary?.projectionValues?.agentPreset;
        return summary?.blank && draft.phase === "editing" && (options?.agentPreset === void 0 || typeof preset !== "string" || preset === options.agentPreset);
      }).sort((a, b) => b[1].lastUsed - a[1].lastUsed)[0]?.[0] ?? await createDraft(options?.agentPreset);
      if (disposed) throw new Error("Projectless plugin unloaded");
      select();
      rememberBlank(target2);
      if (previous !== target2) ctx.uiWorkspace.openSession(target2);
      const initialize = options !== void 0 && (options.prompt !== void 0 || (options.whenDraftExists ?? (options.clearPreviousDraft === true ? "replace" : "keep")) === "replace");
      if (initialize) {
        const reference = held.get(target2);
        if (reference === void 0) throw new Error("\u8349\u7A3F\u8F93\u5165\u4F5C\u7528\u57DF\u4E0D\u53EF\u7528");
        const binding = await reference.ready;
        if (disposed) throw new Error("Projectless plugin unloaded");
        if (conversation.input.requestDraftInitialization(binding, options) === "blocked") throw new Error("\u8F93\u5165\u5DF2\u9501\u5B9A\uFF0C\u65E0\u6CD5\u521D\u59CB\u5316\u65B0\u8349\u7A3F");
      }
      return target2;
    }
    const target = cache.find(keyOf(workspaceId));
    const workspace = ctx.workspaces.list.getSnapshot();
    if (target !== void 0 && sessions.list.getSnapshot().byId[target]?.blank && !workspace.archivedSessionIds?.includes(target) && workspace.items.some((item) => item.workspaceId === workspaceId && item.sessionIds.includes(target))) {
      select(workspaceId);
      if (previous !== target) ctx.uiWorkspace.openSession(target);
      return target;
    }
    select(workspaceId);
    await ctx.uiWorkspace.openWorkspace(workspaceId);
    return currentId();
  };
  let switching = false;
  const transfer = (workspaceId, confirm) => {
    const from = currentId();
    if (switching || disposed) return Promise.resolve();
    switching = true;
    return schedule(async () => {
      if (disposed || currentId() !== from) return;
      if (!from || !sessions.list.getSnapshot().byId[from]?.blank) {
        await openEditor(workspaceId);
        return;
      }
      if (workspaceId === workspaceOf(from) && (workspaceId || drafts.has(from))) return;
      const checkIdle = (id) => {
        const draft = drafts.get(id);
        if (disposed || !sessions.list.getSnapshot().byId[id]?.blank || draft && draft.phase !== "editing") {
          throw new Error("\u4F1A\u8BDD\u6B63\u5728\u53D1\u9001\u6216\u5DF2\u5305\u542B\u6D88\u606F\uFF0C\u65E0\u6CD5\u8FC1\u79FB");
        }
      };
      checkIdle(from);
      const to = workspaceId ? await ctx.uiWorkspace.connectWorkspace(workspaceId) : [...drafts].filter(([, d]) => d.phase === "editing").sort((a, b) => b[1].lastUsed - a[1].lastUsed)[0]?.[0] ?? await createDraft();
      if (disposed) return;
      rememberBlank(from, workspaceOf(from));
      rememberBlank(to, workspaceId);
      await Promise.all([held.get(from).ready, held.get(to).ready]);
      const check = () => {
        checkIdle(from);
        checkIdle(to);
        if (ctx.workspaces.list.getSnapshot().phase !== "ready" || currentId() !== from || workspaceOf(to) !== workspaceId) throw new Error("\u5F53\u524D\u4F1A\u8BDD\u6216\u76EE\u6807\u9879\u76EE\u5DF2\u53D8\u5316");
      };
      check();
      const catalog = await nativeCall("models", "catalog").catch(() => void 0);
      const read = (id) => {
        const values = sessions.list.getSnapshot().byId[id]?.projectionValues;
        const model = draftSelection(catalog, values.modelSelection?.next ?? values.modelSelection?.lastUsed);
        if (!values.permissions || !values.agentPreset || !values.plan) throw new Error("\u65E0\u6CD5\u786E\u8BA4\u5F53\u524D\u63A7\u5236\u9879");
        return { model, preset: values.agentPreset, permission: values.permissions.currentValue, plan: values.plan.active };
      };
      const desired = read(from);
      const original = read(to);
      const controls = async (restore2) => {
        if (!sessions.list.getSnapshot().byId[to]?.blank || disposed) throw new Error(t("transfer.failed"));
        const next = restore2 ? original : desired;
        const local = drafts.get(to);
        if (local) {
          Object.assign(local, next);
          sessions.updateProjectlessDraft(to, "modelSelection", { next: next.model });
          sessions.updateProjectlessDraft(to, "permissions", { currentValue: next.permission });
          sessions.updateProjectlessDraft(to, "agentPreset", next.preset);
          sessions.updateProjectlessDraft(to, "plan", { active: next.plan });
          return;
        }
        const command = async (line) => {
          const response = await nativeCall("commands", "execute", to, line, []);
          if (response?.result.kind !== "success") throw new Error("\u76EE\u6807\u9879\u76EE\u4E0D\u652F\u6301\u539F\u63A7\u5236\u9879");
        };
        if (restore2) await sessions.refreshProjections(to);
        const previous = read(to);
        if (!restore2 && JSON.stringify(previous) !== JSON.stringify(original)) throw new Error(t("transfer.failed"));
        if (previous.preset !== next.preset) {
          await nativeCall("agentPresets", "select", to, next.preset);
          await sessions.refreshProjections(to);
        }
        const current = read(to);
        if (current.permission !== next.permission) await command("/permission " + next.permission);
        if (current.plan !== next.plan) await command(next.plan ? "/plan" : "/plan off");
        const finish = async () => {
          await sessions.refreshProjections(to);
          const applied = read(to);
          if (applied.permission !== next.permission || applied.plan !== next.plan || applied.preset !== next.preset) {
            throw new Error(t("transfer.failed"));
          }
          if (JSON.stringify(applied.model) !== JSON.stringify(next.model)) {
            if (!next.model) throw new Error("\u65E0\u6CD5\u4FDD\u7559\u539F\u6A21\u578B");
            await nativeCall("session", "selectModel", { sessionId: to, ...next.model });
            await sessions.refreshProjections(to);
          }
          if (JSON.stringify(read(to)) !== JSON.stringify(next)) throw new Error("\u65E0\u6CD5\u786E\u8BA4\u76EE\u6807\u63A7\u5236\u9879\uFF0C\u5DF2\u4FDD\u7559\u539F\u8349\u7A3F");
        };
        if (restore2) await finish();
        else return finish;
      };
      if (conversation.blocks.storeFor(from).getSnapshot() || conversation.blocks.storeFor(to).getSnapshot()) {
        throw new Error(t("transfer.failed"));
      }
      const lock = { reason: t("progress.create") };
      conversation.blocks.set(from, lock);
      conversation.blocks.set(to, lock);
      try {
        await transferDraft(conversation, from, to, confirm, check, controls, () => {
          ctx.uiWorkspace.openSession(to);
          select(workspaceId);
        });
      } finally {
        for (const id of [from, to]) {
          if (conversation.blocks.storeFor(id).getSnapshot() === lock) conversation.blocks.set(id, void 0);
        }
      }
    }).finally(() => {
      switching = false;
    });
  };
  const switchProjectless = () => schedule(async () => {
    const id = await openEditor();
    if (id === void 0) throw new Error("\u65E0\u9879\u76EE\u8349\u7A3F\u4E0D\u53EF\u7528");
    return id;
  });
  const restore = switchProjectless;
  ctx.on("projectless/new-session", (workspaceId, currentSessionId, options) => {
    const current = currentSessionId ?? currentId();
    if (workspaceId !== void 0 || current !== void 0 && workspaceOf(current) !== void 0) return void 0;
    void schedule(() => openEditor(void 0, options)).catch(onError);
    return true;
  });
  ctx.on("projectless/draft-rpc", async (endpoint, args, signal) => {
    const input = args[0];
    const id = typeof input === "string" ? input : typeof input === "object" && input !== null ? input.sessionId : void 0;
    const draft = id === void 0 ? void 0 : drafts.get(id);
    if (draft === void 0 || id === void 0) return void 0;
    if ((switching || draft.phase !== "editing") && endpoint !== "commands/list") {
      return { ok: false, error: { code: "projectless/locked", message: "\u8349\u7A3F\u6B63\u5728\u5904\u7406", details: {} } };
    }
    const success = (value) => Promise.resolve({ ok: true, value });
    if (endpoint === "commands/list") return success([
      { name: "permission", description: "\u9009\u62E9\u6743\u9650\u6A21\u5F0F", input: { hint: "\u6743\u9650\u6A21\u5F0F" } },
      { name: "plan", description: "\u5207\u6362\u89C4\u5212\u6A21\u5F0F" }
    ]);
    if (endpoint === "session/selectModel") {
      const model = input;
      const catalog = await nativeCall("models", "catalog");
      signal.throwIfAborted();
      if (disposed || switching || draft.phase !== "editing") throw new Error("\u8349\u7A3F\u5DF2\u9501\u5B9A");
      requireCatalogSelection(catalog, model);
      draft.model = {
        provider: model.provider,
        model: model.model,
        ...model.reasoningEffort === void 0 ? {} : { reasoningEffort: model.reasoningEffort }
      };
      sessions.updateProjectlessDraft(id, "modelSelection", { next: draft.model });
      return success({});
    }
    if (endpoint === "agentPresets/select") {
      draft.preset = String(args[1]);
      sessions.updateProjectlessDraft(id, "agentPreset", draft.preset);
      return success(draft.preset);
    }
    if (endpoint === "commands/execute") {
      const line = String(args[1]);
      const permission = /^\/permission\s+(\S+)\s*$/.exec(line)?.[1];
      if (permission !== void 0) {
        draft.permission = permission;
        sessions.updateProjectlessDraft(id, "permissions", { currentValue: permission });
        return success({ commandId: `draft-${crypto.randomUUID()}`, result: { kind: "success" } });
      }
      if (/^\/plan(?:\s+(?:on|off))?\s*$/.test(line)) {
        draft.plan = line.endsWith(" off") ? false : line.endsWith(" on") ? true : !draft.plan;
        sessions.updateProjectlessDraft(id, "plan", { active: draft.plan });
        return success({ commandId: `draft-${crypto.randomUUID()}`, result: { kind: "success" } });
      }
    }
    return Promise.resolve({ ok: false, error: {
      code: "projectless/draft-only",
      message: "\u6B64\u64CD\u4F5C\u9700\u8981\u5DF2\u521B\u5EFA\u7684\u4F1A\u8BDD\u3002\u5148\u53D1\u9001\u9996\u6761\u6D88\u606F\uFF0C\u518D\u4F7F\u7528\u8BE5\u547D\u4EE4\u3002",
      details: {}
    } });
  });
  ctx.on("projectless/first-send", (session, text, attachments, mode, signal) => {
    const draft = drafts.get(session.sessionId);
    if (draft === void 0) return void 0;
    if (switching || draft.phase !== "editing") return Promise.resolve({ kind: "error", text: t("progress.busy") });
    if (!draft.model) return Promise.resolve({ kind: "error", text: t("progress.model") });
    const generation = ctx.connection.generation;
    const current = generation.getSnapshot()?.id;
    if (current === void 0) return Promise.resolve({ kind: "error", text: t("progress.failed") });
    const disconnected = new AbortController();
    const unsubscribe = generation.subscribe(() => {
      if (generation.getSnapshot()?.id !== current) disconnected.abort();
    });
    signal = AbortSignal.any([signal, lifetime.signal, disconnected.signal]);
    const choice = { ...draft, model: { ...draft.model } };
    draft.phase = "preparing";
    conversation.blocks.set(session.sessionId, { reason: t("progress.title") });
    const reference = sessions.retain(session.sessionId, { source: "controllerOperation" });
    return (async () => {
      try {
        const result = await createAndSendProjectlessSession(host, {
          list: sessions.list,
          open: (id) => ctx.uiWorkspace.openSession(id)
        }, { text, attachments, mode, signal }, {
          prepareTitle: async (input) => {
            signal.throwIfAborted();
            const catalog = await nativeCall("models", "catalog");
            signal.throwIfAborted();
            requireCatalogSelection(catalog, choice.model);
            return pluginCall("prepare-title", {
              text: input.text.trim() || t("progress.attachment"),
              attachmentsOnly: !input.text.trim(),
              route: choice.model,
              sessionId: crypto.randomUUID()
            }, signal);
          },
          provisionDirectory: async (title) => {
            draft.phase = "creating";
            conversation.blocks.set(session.sessionId, { reason: t("progress.create") });
            return (await pluginCall("create-directory", { token: title.token })).path;
          },
          createSession: async (cwd, title) => {
            return sessions.create({ cwd, sessionId: title.sessionId, ...choice.preset ? { agentPreset: choice.preset } : {} });
          },
          verifyOwnership: async (title) => {
            await pluginCall("check-session", { token: title.token, sessionId: title.sessionId });
          },
          bindPreparedTitle: async (id, title) => {
            signal.throwIfAborted();
            await pluginCall("bind-title", { sessionId: id, token: title.token }, signal);
            await nativeCall("session", "selectModel", { sessionId: id, ...choice.model });
            const applyCommand = async (line) => {
              const result2 = await nativeCall("commands", "execute", id, line, []);
              if (result2 === void 0) throw new Error(`\u5F53\u524D Agent \u9884\u8BBE\u4E0D\u652F\u6301\u8BBE\u7F6E\uFF1A${line}`);
              if (result2.result.kind !== "success") throw new Error(result2.result.text ?? `\u8BBE\u7F6E\u5931\u8D25\uFF1A${line}`);
            };
            await applyCommand(`/permission ${choice.permission}`);
            if (choice.plan) await applyCommand("/plan");
          },
          send: (id, input) => {
            draft.phase = "sending";
            conversation.blocks.set(session.sessionId, { reason: input.attachments.length ? t("progress.upload") : t("progress.send") });
            return adapter.sendFirstPrompt(id, session.sessionId, () => {
              if (!disposed) conversation.blocks.set(session.sessionId, { reason: t("progress.send") });
            }, input.text, input.attachments, input.mode, input.signal);
          },
          removeDirectory: async (title) => {
            await pluginCall("remove-directory", { token: title.token });
          },
          commitDirectory: (title) => pluginCall("commit-directory", { token: title.token }).then(() => {
          }),
          isCurrentTarget: () => isCurrentSession(sessions.list.getSnapshot(), session.sessionId),
          signal,
          onError
        }, diagnostics);
        if (result.acceptance === "unknown") {
          draft.phase = "confirming";
          draft.receipt = result.receipt;
          draft.accept = result.accept;
          conversation.blocks.set(session.sessionId, { reason: t("progress.pending") });
          adapter.setRecovery(session.sessionId, { label: t("progress.view"), run: async () => {
            ctx.uiWorkspace.openSession(result.receipt.sessionId);
          } });
          reconcile();
          return { kind: "error", text: t("progress.unknown") };
        }
        if (result.acceptance === "accepted") {
          finishAccepted(session.sessionId, result.receipt.sessionId, result.accept());
        }
        return result.acceptance === "accepted" ? { kind: "success" } : { kind: "error" };
      } catch (error) {
        if (error instanceof RollbackIncompleteError && !disposed) {
          draft.phase = "cleanup";
          conversation.blocks.set(session.sessionId, { reason: t("progress.cleanup") });
          adapter.setRecovery(session.sessionId, { label: t("progress.retry"), run: async () => {
            await error.retryCleanup();
            if (disposed) return;
            draft.phase = "editing";
            adapter.setRecovery(session.sessionId);
            conversation.blocks.set(session.sessionId, void 0);
          } });
        }
        onError(error);
        return { kind: "error", text: t("progress.failed") };
      } finally {
        unsubscribe();
        if (!disposed && drafts.has(session.sessionId) && draft.phase !== "confirming" && draft.phase !== "cleanup") {
          draft.phase = "editing";
          conversation.blocks.set(session.sessionId, void 0);
        }
        reference.release();
      }
    })();
  });
  const releaseDraft = (id) => {
    const draft = drafts.get(id);
    drafts.delete(id);
    cache.remove(id);
    const reference = held.get(id);
    held.delete(id);
    reference?.release();
    if (draft) sessions.discardProjectlessDraft(id);
  };
  const finishAccepted = (draftId, sessionId, cleanup2) => {
    adapter.endFirstSend(sessionId);
    adapter.setRecovery(draftId);
    if (!disposed) {
      conversation.blocks.set(draftId, void 0);
      releaseDraft(draftId);
    }
    const retry = async () => {
      await cleanup2();
      adapter.setRecovery(sessionId);
    };
    void retry().catch((error) => {
      if (disposed) return;
      onError(error);
      adapter.setRecovery(sessionId, { label: t("progress.commit"), run: retry });
    });
  };
  const reconcile = () => {
    for (const [id, draft] of drafts) {
      const receipt = draft.receipt;
      const accept = draft.accept;
      if (draft.phase !== "confirming" || receipt === void 0 || accept === void 0 || !adapter.admission(receipt.sessionId)?.observed) continue;
      delete draft.receipt;
      finishAccepted(id, receipt.sessionId, accept());
    }
  };
  ctx.on("projectless/reconcile", reconcile);
  let observing = false;
  const observe = () => {
    if (observing || disposed || !initialized || sessions.list.getSnapshot().phase !== "ready" || ctx.workspaces.list.getSnapshot().phase !== "ready") return;
    observing = true;
    try {
      reconcile();
      for (const id2 of held.keys()) {
        if (!drafts.has(id2) && sessions.list.getSnapshot().byId[id2]?.blank === false) releaseDraft(id2);
      }
      const id = currentId();
      if (id !== void 0) {
        const workspaceId = isProjectlessSession(id) ? void 0 : workspaceOf(id);
        select(workspaceId);
        if (sessions.list.getSnapshot().byId[id]?.blank) rememberBlank(id, workspaceId);
      } else if (readSelection() !== void 0 && !ctx.workspaces.list.getSnapshot().items.some((item) => item.workspaceId === readSelection())) select();
    } finally {
      observing = false;
    }
  };
  ctx.effect(() => {
    const offSessions = sessions.list.subscribe(observe);
    const offWorkspaces = ctx.workspaces.list.subscribe(observe);
    return () => {
      offSessions();
      offWorkspaces();
    };
  }, "projectless: follow selection and retain browser drafts");
  ctx.effect(() => {
    const initialize = () => {
      if (initialized || sessions.list.getSnapshot().phase !== "ready" || ctx.workspaces.list.getSnapshot().phase !== "ready") return;
      initialized = true;
      const current = currentId();
      if (selection.kind !== "unset" && (current === void 0 || sessions.list.getSnapshot().byId[current]?.blank)) {
        const selected = readSelection();
        const target = selected !== void 0 && ctx.workspaces.list.getSnapshot().items.some((item) => item.workspaceId === selected) ? selected : void 0;
        void schedule(() => openEditor(target)).catch(onError);
      } else observe();
    };
    const offSessions = sessions.list.subscribe(initialize);
    const offWorkspaces = ctx.workspaces.list.subscribe(initialize);
    initialize();
    return () => {
      offSessions();
      offWorkspaces();
    };
  }, "projectless: restore the empty project choice");
  ctx.effect(() => () => {
    disposed = true;
    lifetime.abort(new Error("Projectless plugin unloaded"));
    for (const reference of held.values()) reference.release();
    held.clear();
    for (const id of drafts.keys()) sessions.discardProjectlessDraft(id);
  }, "projectless: draft lifetime");
  return { transfer, start: switchProjectless, restore, select, switchWorkspace: (id) => schedule(() => openEditor(id)).then(() => {
  }), isProjectlessSession };
}

// src/client/settings.tsx
var import_react = require("react");
var import_dsh_client_ui_primitives = require("@deepseek-ai/dsh-client-ui-primitives");
var import_jsx_runtime = require("react/jsx-runtime");
function ProjectlessSettings({ rpc, browse, t, enabled }) {
  const [path, setPath] = (0, import_react.useState)("");
  const [active, setActive] = (0, import_react.useState)("");
  const [busy, setBusy] = (0, import_react.useState)(true);
  const [error, setError] = (0, import_react.useState)("");
  const [saved, setSaved] = (0, import_react.useState)(false);
  (0, import_react.useEffect)(() => {
    let mounted = true;
    void requestProjectlessRoot(rpc).then((root) => {
      if (mounted) {
        setPath(root);
        setActive(root);
      }
    }).catch((reason) => {
      if (mounted) setError(String(reason));
    }).finally(() => {
      if (mounted) setBusy(false);
    });
    return () => {
      mounted = false;
    };
  }, [rpc]);
  const run = async (operation) => {
    setBusy(true);
    setError("");
    setSaved(false);
    try {
      await operation();
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : String(reason));
    } finally {
      setBusy(false);
    }
  };
  return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("section", { className: "dsh-projectless-settings", "aria-label": t("settings.title"), children: [
    /* @__PURE__ */ (0, import_jsx_runtime.jsx)("strong", { children: t("settings.title") }),
    /* @__PURE__ */ (0, import_jsx_runtime.jsx)("label", { htmlFor: "projectless-root", children: t("settings.root") }),
    /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { className: "dsh-projectless-settings-controls", children: [
      /* @__PURE__ */ (0, import_jsx_runtime.jsx)("input", { id: "projectless-root", value: path, disabled: busy || !enabled, onChange: (event) => {
        setPath(event.target.value);
        setSaved(false);
      } }),
      /* @__PURE__ */ (0, import_jsx_runtime.jsx)(import_dsh_client_ui_primitives.Button, { disabled: busy || !enabled, onClick: () => {
        void run(async () => {
          const chosen = await browse();
          if (chosen !== null) setPath(chosen);
        });
      }, children: t("settings.browse") }),
      /* @__PURE__ */ (0, import_jsx_runtime.jsx)(import_dsh_client_ui_primitives.Button, { disabled: busy || !enabled || path.trim() === "", onClick: () => {
        void run(async () => {
          const result = await rpc.call(PROJECTLESS_RPC_CHANNEL, projectlessEndpoint("save-root"), { path: path.trim() });
          if (!result.ok) throw new Error(result.error.message);
          const root = result.value.root;
          setActive(root);
          setPath(root);
          setSaved(true);
        });
      }, children: t("settings.save") })
    ] }),
    /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("small", { children: [
      t("settings.active"),
      "\uFF1A",
      active
    ] }),
    saved && /* @__PURE__ */ (0, import_jsx_runtime.jsx)("small", { role: "status", children: t("settings.saved") }),
    error && /* @__PURE__ */ (0, import_jsx_runtime.jsx)("small", { role: "alert", className: "dsh-codexlike-projectless-error", children: error })
  ] });
}

// src/client/native-ui.tsx
var import_react_dom = require("react-dom");
var import_dsh_client_ui_primitives2 = require("@deepseek-ai/dsh-client-ui-primitives");
var import_react2 = require("react");

// src/shared/target.json
var target_default = {
  version: "0.3.0-rc.4",
  build: "63fc956a03bd0f5959dc06614651ee8016a6b53e",
  dirty: false,
  asar: "715c9f5238f0a22f374506f3c529efb6f5085119703e8a7acc47e1982f58f80e",
  modules: {
    "dsh-client-file-upload/lib/client.js": "f11ff8420f16e9f0b8ed3749332dccb03fd9c06deb5efb5b3f6abef8352b3638",
    "dsh-api-gateway/lib/client.browser.js": "f4ff736cb9eba31499c95eecdaadb87969b46a5edcff310d9009aa32ef032441",
    "dsh-api-session-controller/lib/client.js": "342d90e4843ff89d91e6fba1d7ad9749f102bb375480667a6197025466230054",
    "dsh-api-workspace-controller/lib/client.js": "1f87227f100f8ac04a773836a012d0d39030caa77639a02570d49141c1e4e51a",
    "dsh-client-connection/lib/index.js": "afb7e16a34fa8fb4f765cf2dbe0775eaabe1cafb62b9f1bbe91a9690b2d57987",
    "dsh-api-gateway/lib/index.js": "9040b94bf15da33ff8a0756e7cd408b269c149657d5ca3a1b1692892a22bf1b0",
    "dsh-client-ui-conversation/lib/client.js": "d1d427a7d8012fca7f5f6757a1ecaa0d3547576217cbbf8903b2f7010591481b",
    "dsh-client-ui-workspace/lib/client.js": "b8a77e44b833d2d5893201fdef8ffb3b210eb227032f72b946c3fd86eb466227",
    "dsh-session-title/lib/index.js": "ce9aa7dbadd91cae0fc8c348d228951f2cf8b768ef724e973db03f8b2f3c8446",
    "dsh-api-session-controller/lib/index.js": "b01d403a8519fe3f1b18fd7f4a1733b345c0465582776f594d8d13b3b0310c28"
  },
  plugin: "3.0.0"
};

// src/shared/runtime.ts
var TARGET_DSH_VERSION = target_default.version;
var TARGET_BUILD = target_default.build;
var RUNTIME_PACKAGE_VERSION = target_default.plugin;
var ADAPTER_ID = `desktop-${target_default.version}-${target_default.build.slice(0, 8)}-runtime-3`;
var TARGET_MODULES = target_default.modules;
function matchesHostRuntime(host) {
  return host.state === "ready" && host.adapter === ADAPTER_ID && host.version === RUNTIME_PACKAGE_VERSION && host.build === TARGET_BUILD && host.missingCapabilities.length === 0;
}
var RUNTIME_WRAPPER = Symbol.for("dsh-codexlike-projectless.runtime-wrapper");
var wrapperGeneration = 0;
function originalInstance(value) {
  return value?.[Symbol.for("cordis.original")] ?? value;
}
function wrapRuntimeMethod(target, key, replacement) {
  target = originalInstance(target);
  const descriptor = Object.getOwnPropertyDescriptor(target, key);
  const original = target[key];
  if (typeof original !== "function") throw new Error(`Missing runtime method: ${key}`);
  const installed = function(...args) {
    return replacement(original, this, args);
  };
  Object.defineProperty(installed, RUNTIME_WRAPPER, { value: { target, key, original, installed, generation: ++wrapperGeneration } });
  target[key] = installed;
  if (target[key] !== installed) throw new Error(`Runtime method is not writable: ${key}`);
  return () => {
    if (target[key] !== installed) return;
    if (descriptor) Object.defineProperty(target, key, descriptor);
    else delete target[key];
  };
}

// src/client/native-ui.tsx
var import_jsx_runtime2 = require("react/jsx-runtime");
function installNativeUi(ctx, options) {
  const {
    core,
    generation,
    status,
    disposers,
    isDraft,
    requireActive,
    readyForBusiness,
    installed,
    localFiles,
    recoveries,
    subscribeRecovery,
    subscribeStatus
  } = options;
  const conversation = ctx.conversation;
  const inputDefinition = core.entries("conversation.composer.bar")[0];
  if (!inputDefinition) throw new Error("Native input factory missing");
  if (core.entries("conversation.composer.bar").length !== 1) throw new Error("\u8F93\u5165\u63D2\u69FD\u5B58\u5728\u5176\u4ED6\u63A5\u7BA1\uFF0C\u672C\u7EC4\u5408\u5C1A\u672A\u9A8C\u8BC1");
  const OriginalInput = inputDefinition.component;
  function AdaptedInput(props) {
    const useFileUploads = (selector) => {
      const source = props.useFileUploads((value) => value);
      const display = (0, import_react2.useMemo)(() => Object.fromEntries(Object.entries(source).map(([id, value]) => [
        id,
        isDraft(props.sessionId) && localFiles.get(id) === props.sessionId && value.status === "projectless-pending" ? { status: "ready" } : value
      ])), [source, props.sessionId]);
      return selector(display);
    };
    return (0, import_react2.createElement)(OriginalInput, { ...props, useFileUploads });
  }
  Object.defineProperty(AdaptedInput, RUNTIME_WRAPPER, { value: { target: inputDefinition, original: OriginalInput, installed: AdaptedInput, generation } });
  disposers.push(() => {
    if (inputDefinition.component !== AdaptedInput) return;
    inputDefinition.component = OriginalInput;
    core.markDirty("conversation.composer.bar", core.record("conversation.composer.bar"));
  });
  inputDefinition.component = AdaptedInput;
  core.markDirty("conversation.composer.bar", core.record("conversation.composer.bar"));
  const sidebar = core.entries("sidebar.workspaces")[0];
  if (!sidebar || core.entries("sidebar.workspaces").length !== 1) throw new Error("\u539F\u751F\u4FA7\u680F\u7EC4\u4EF6\u8FB9\u754C\u4E0D\u5339\u914D");
  const OriginalSidebar = sidebar.component;
  function AdaptedSidebar(props) {
    const root = (0, import_react2.useRef)(null);
    const [actions, setActions] = (0, import_react2.useState)(null);
    const ready = (0, import_react2.useSyncExternalStore)(subscribeStatus, () => status.state === "ready");
    (0, import_react2.useLayoutEffect)(() => {
      const container = root.current;
      if (!container || !ready) return;
      const refresh = () => setActions(container.querySelector('[data-row-key="workspace:"] > span[class$="_rowActions"]'));
      refresh();
      const observer = new MutationObserver(refresh);
      observer.observe(container, { childList: true, subtree: true });
      return () => observer.disconnect();
    }, [ready]);
    const label = props.t("actions.newSession.aria", { name: props.t("group.ungrouped") });
    return /* @__PURE__ */ (0, import_jsx_runtime2.jsxs)("div", { ref: root, style: { display: "contents" }, children: [
      /* @__PURE__ */ (0, import_jsx_runtime2.jsx)(OriginalSidebar, { ...props }),
      ready && actions && (0, import_react_dom.createPortal)(
        /* @__PURE__ */ (0, import_jsx_runtime2.jsx)(
          "button",
          {
            type: "button",
            className: "dsh-projectless-sidebar-new",
            "aria-label": label,
            title: label,
            onClick: (event) => {
              event.stopPropagation();
              requireActive();
              void ctx.bail("projectless/restore-draft");
            },
            children: /* @__PURE__ */ (0, import_jsx_runtime2.jsx)(import_dsh_client_ui_primitives2.IconNewChatOutlineRegular, { size: 14 })
          }
        ),
        actions
      )
    ] });
  }
  disposers.push(() => {
    if (sidebar.component !== AdaptedSidebar) return;
    sidebar.component = OriginalSidebar;
    core.markDirty("sidebar.workspaces", core.record("sidebar.workspaces"));
  });
  sidebar.component = AdaptedSidebar;
  core.markDirty("sidebar.workspaces", core.record("sidebar.workspaces"));
  const installFactory = () => {
    const definition = core.factory("conversation.content");
    if (!definition) return;
    const Original = definition.component;
    function AdaptedContent(props) {
      const renderSlot = (name2, owner, ...rest) => {
        if (!readyForBusiness()) return props.renderSlot(name2, owner, ...rest);
        if (name2 === "conversation.hero.workspace") return (0, import_react2.createElement)(
          import_react2.Fragment,
          null,
          props.renderSlot(name2, owner, ...rest),
          (0, import_react2.createElement)(NativeProjectExtras, { owner, ctx, requireActive })
        );
        if (name2 !== "conversation.composer.bar") return props.renderSlot(name2, owner, ...rest);
        let input = owner;
        if (isDraft(props.sessionId)) {
          const block = conversation.blocks.storeFor(props.sessionId).getSnapshot();
          input = { ...owner, disabled: false, placeholder: block?.reason ?? props.t("placeholder.hero"), ...block ? { blocked: block } : {} };
        }
        return (0, import_react2.createElement)(
          import_react2.Fragment,
          null,
          props.renderSlot(name2, input, ...rest),
          (0, import_react2.createElement)(RecoveryControl, { sessionId: props.sessionId, getAction: () => recoveries.get(props.sessionId), subscribe: subscribeRecovery, requireActive })
        );
      };
      const workspaces = props.useWorkspaces((state) => state);
      const project = workspaces.items.find((item) => item.sessionIds.includes(props.sessionId));
      const t = (key, ...args) => key === "hero.chooseWorkspace" && !project && readyForBusiness() ? ctx.bail("projectless/label") ?? "\u65E0\u9879\u76EE" : props.t(key, ...args);
      return (0, import_react2.createElement)(Original, { ...props, renderSlot, t });
    }
    Object.defineProperty(AdaptedContent, RUNTIME_WRAPPER, { value: { target: definition, original: Original, installed: AdaptedContent, generation } });
    disposers.push(() => {
      if (definition.component !== AdaptedContent) return;
      definition.component = Original;
      core.markFactoryDirty(core.factoryRecord("conversation.content"));
    });
    definition.component = AdaptedContent;
    core.markFactoryDirty(core.factoryRecord("conversation.content"));
  };
  installFactory();
  let known = core.factory("conversation.content");
  disposers.push(core.subscribeFactory("conversation.content", () => {
    const next = core.factory("conversation.content");
    if (next === known || !installed()) return;
    known = next;
    installFactory();
  }));
}
function NativeProjectExtras({ owner, ctx, requireActive }) {
  const [seat, setSeat] = (0, import_react2.useState)(null);
  const button = (0, import_react2.useRef)(null);
  (0, import_react2.useLayoutEffect)(() => {
    const anchor = owner.anchorRef?.current;
    if (!anchor || owner.selectedId === void 0) {
      setSeat(null);
      return;
    }
    const row = anchor.parentElement;
    const position = row.style.position;
    row.style.position = "relative";
    anchor.dataset.projectlessChip = "";
    setSeat(row);
    const place = () => {
      const icon = (anchor.querySelector("svg") ?? anchor).getBoundingClientRect();
      const bounds = row.getBoundingClientRect();
      if (!button.current) return;
      button.current.style.left = icon.left - bounds.left + "px";
      button.current.style.top = icon.top - bounds.top + "px";
    };
    const observer = new ResizeObserver(place);
    observer.observe(row);
    return () => {
      observer.disconnect();
      delete anchor.dataset.projectlessChip;
      row.style.position = position;
    };
  }, [owner.anchorRef, owner.selectedId]);
  return seat && owner.selectedId !== void 0 ? (0, import_react_dom.createPortal)(
    /* @__PURE__ */ (0, import_jsx_runtime2.jsx)(
      "button",
      {
        type: "button",
        ref: button,
        className: "dsh-projectless-entry",
        "aria-label": ctx.locale.bind("dsh-codexlike-projectless")("entry.new"),
        title: ctx.locale.bind("dsh-codexlike-projectless")("entry.new"),
        onClick: (event) => {
          event.stopPropagation();
          requireActive();
          void ctx.bail("projectless/open-draft");
        },
        children: /* @__PURE__ */ (0, import_jsx_runtime2.jsx)(import_dsh_client_ui_primitives2.IconCloseOutlineRegular, { size: 16 })
      }
    ),
    seat
  ) : null;
}
function RecoveryControl({ sessionId, getAction, subscribe, requireActive }) {
  const action = (0, import_react2.useSyncExternalStore)(subscribe, getAction);
  const [retrying, setRetrying] = (0, import_react2.useState)(false);
  const [error, setError] = (0, import_react2.useState)("");
  (0, import_react2.useLayoutEffect)(() => {
    setError("");
  }, [sessionId, action]);
  if (!action) return null;
  return /* @__PURE__ */ (0, import_jsx_runtime2.jsxs)("div", { className: "dsh-projectless-recovery", children: [
    /* @__PURE__ */ (0, import_jsx_runtime2.jsx)("button", { type: "button", disabled: retrying, onClick: () => {
      requireActive();
      setRetrying(true);
      setError("");
      void action.run().catch(() => setError("\u64CD\u4F5C\u5C1A\u672A\u5B8C\u6210\uFF0C\u53EF\u4EE5\u91CD\u8BD5\u3002")).finally(() => setRetrying(false));
    }, children: action.label }),
    error && /* @__PURE__ */ (0, import_jsx_runtime2.jsx)("span", { role: "status", children: error })
  ] });
}

// src/client/admission.ts
function trackNativeSubmission(admission, begin, input) {
  const submission = begin({
    ...input,
    onAccept() {
      admission.accepted = true;
      input.onAccept?.();
    },
    onRetire(settlement) {
      if (settlement.reason === "observed") admission.observed = true;
      input.onRetire?.(settlement);
    }
  });
  admission.requestId = submission.requestId;
  return submission;
}
function matchesNativeSubmission(requestId, message) {
  return requestId !== void 0 && message.source?.kind === "user" && message.source.rpcId === requestId;
}
function classifyNativeAdmission(admission, outcome) {
  if (admission?.accepted || admission?.observed || outcome.kind === "success") return "accepted";
  if (!admission?.dispatched) return "rejected";
  if (!admission.errorCode || admission.errorCode.startsWith("gateway/") || admission.errorCode.startsWith("carrier/") || admission.errorCode.includes("cancel")) return "unknown";
  return "rejected";
}

// src/client/attachments.ts
async function uploadDeferredAttachments(conversation, sessionId, ids, deferred, signal) {
  const pending = [];
  for (const id of ids) {
    if (!deferred.has(id)) continue;
    const attachment = conversation.draftAttachments.get(id);
    if (!attachment) continue;
    signal?.throwIfAborted();
    conversation.beginFileUpload(sessionId, attachment);
    const operation = conversation.fileUploadOperations.get(id);
    const abort = () => operation.controller.abort(signal?.reason);
    signal?.addEventListener("abort", abort, { once: true });
    if (signal?.aborted) abort();
    pending.push(operation.done.finally(() => signal?.removeEventListener("abort", abort)));
  }
  await Promise.all(pending);
  signal?.throwIfAborted();
}

// src/client/attachment-runtime.ts
function installAttachmentRuntime(conversation, wrap, localFiles, isLocal, requireActive) {
  wrap(conversation, "beginFileUpload", (original, receiver, args) => {
    if (!isLocal(args[0])) return original.apply(receiver, args);
    requireActive();
    const attachment = args[1];
    receiver.fileUploadOperations.get(attachment.id)?.controller.abort();
    receiver.fileUploadOperations.delete(attachment.id);
    localFiles.set(attachment.id, args[0]);
    receiver.fileUploads.update((state) => {
      state[attachment.id] = { status: "projectless-pending" };
    });
  });
  wrap(conversation, "releaseDraftAttachment", (original, receiver, args) => {
    localFiles.delete(args[0]);
    return original.apply(receiver, args);
  });
  wrap(conversation, "rebindDraftFiles", (original, receiver, args) => {
    const result = original.apply(receiver, args);
    if (!isLocal(args[0])) for (const id of args[1]) localFiles.delete(id);
    return result;
  });
  wrap(conversation, "sendSession", async (original, receiver, args) => {
    const [session, , attachmentIds, , signal] = args;
    if (isLocal(session.sessionId)) throw new Error("Local draft cannot be sent directly");
    if (attachmentIds.some((id) => localFiles.has(id))) {
      requireActive();
      const owner = localFiles.get(attachmentIds[0]);
      if (!owner || attachmentIds.some((id) => localFiles.get(id) !== owner || !receiver.draftAttachments.has(id))) {
        throw new Error("\u9644\u4EF6\u5F52\u5C5E\u65E0\u6548");
      }
      await uploadDeferredAttachments(receiver, session.sessionId, attachmentIds, localFiles, signal);
      requireActive();
      if (attachmentIds.some((id) => receiver.fileUploads.getSnapshot()[id]?.status !== "ready")) throw new Error("\u9644\u4EF6\u4E0A\u4F20\u5931\u8D25");
    }
    signal?.throwIfAborted();
    return original.apply(receiver, args);
  });
}

// src/client/git-graph-046.ts
var graph046Source = '(workspaceId) => {\n				const target = resolveTarget(workspaceId);\n				if (target === void 0) {\n					original.call(navigation);\n					return;\n				}\n				if (routing.has(target)) return;\n				routing.add(target);\n				(async () => {\n					const configResult = await git.config();\n					if (!configResult.ok || !configResult.value.autoIsolate) {\n						original.call(navigation, target);\n						return;\n					}\n					const config = configResult.value;\n					const item = registry.list.getSnapshot().items.find((entry) => entry.workspaceId === target);\n					if (item === void 0) {\n						original.call(navigation, target);\n						return;\n					}\n					const home = config.worktreesHome;\n					if (item.path.startsWith(home + "/") || item.path.startsWith(home + "\\\\")) {\n						original.call(navigation, target);\n						return;\n					}\n					const status = await git.status(item.path);\n					if (!status.ok || status.value === null) {\n						original.call(navigation, target);\n						return;\n					}\n					const name = `s-${Date.now().toString(36)}`;\n					const baseRef = config.autoBaseline === "default" ? "origin/HEAD" : void 0;\n					const created = await git.addWorktree(item.path, name, baseRef);\n					if (!created.ok) {\n						console.warn(`${TAG} worktree creation failed; starting the session in the main checkout instead`, created.error);\n						original.call(navigation, target);\n						return;\n					}\n					let registeredId;\n					try {\n						const workspace = await registry.create({ path: created.value.path });\n						registeredId = workspace.workspaceId;\n						original.call(navigation, workspace.workspaceId);\n					} catch (error) {\n						if (registeredId !== void 0 && typeof registry.delete === "function") try {\n							await registry.delete(registeredId);\n						} catch (cleanupError) {\n							console.warn(`${TAG} could not drop the failed workspace registration`, cleanupError);\n						}\n						await git.removeWorktree(item.path, created.value.path, { force: true });\n						console.warn(`${TAG} workspace registration failed; rolled back the worktree`, error);\n						original.call(navigation, target);\n					}\n				})().catch((error) => {\n					console.warn(`${TAG} routing failed; using the official behavior`, error);\n					original.call(navigation, target);\n				}).finally(() => {\n					routing.delete(target);\n				});\n			}';
function bindGraph046(original, navigation, registry, git, routing, resolveTarget) {
  const TAG = "[git-graph] auto-isolation";
  const routed = (workspaceId) => {
    const target = resolveTarget(workspaceId);
    if (target === void 0) {
      original.call(navigation);
      return;
    }
    if (routing.has(target)) return;
    routing.add(target);
    (async () => {
      const configResult = await git.config();
      if (!configResult.ok || !configResult.value.autoIsolate) {
        original.call(navigation, target);
        return;
      }
      const config = configResult.value;
      const item = registry.list.getSnapshot().items.find((entry) => entry.workspaceId === target);
      if (item === void 0) {
        original.call(navigation, target);
        return;
      }
      const home = config.worktreesHome;
      if (item.path.startsWith(home + "/") || item.path.startsWith(home + "\\")) {
        original.call(navigation, target);
        return;
      }
      const status = await git.status(item.path);
      if (!status.ok || status.value === null) {
        original.call(navigation, target);
        return;
      }
      const name2 = `s-${Date.now().toString(36)}`;
      const baseRef = config.autoBaseline === "default" ? "origin/HEAD" : void 0;
      const created = await git.addWorktree(item.path, name2, baseRef);
      if (!created.ok) {
        console.warn(`${TAG} worktree creation failed; starting the session in the main checkout instead`, created.error);
        original.call(navigation, target);
        return;
      }
      let registeredId;
      try {
        const workspace = await registry.create({ path: created.value.path });
        registeredId = workspace.workspaceId;
        original.call(navigation, workspace.workspaceId);
      } catch (error) {
        if (registeredId !== void 0 && typeof registry.delete === "function") try {
          await registry.delete(registeredId);
        } catch (cleanupError) {
          console.warn(`${TAG} could not drop the failed workspace registration`, cleanupError);
        }
        await git.removeWorktree(item.path, created.value.path, { force: true });
        console.warn(`${TAG} workspace registration failed; rolled back the worktree`, error);
        original.call(navigation, target);
      }
    })().catch((error) => {
      console.warn(`${TAG} routing failed; using the official behavior`, error);
      original.call(navigation, target);
    }).finally(() => {
      routing.delete(target);
    });
  };
  return routed;
}

// src/client/session-dispatch.ts
var compact = (source) => source.replace(/\s/g, "");
var isGraph = (method) => compact(Function.prototype.toString.call(method)) === compact(graph046Source);
var isNative = (method) => compact(Function.prototype.toString.call(method)).includes("constworkspace=this.workspaces.list.getSnapshot()");
var TERMINAL = Symbol.for("dsh-codexlike-projectless.session-terminal");
var NATIVE = Symbol.for("dsh-codexlike-projectless.native-start-session");
function gitGraphTransport() {
  const post = async (endpoint, payload) => {
    try {
      const response = await fetch(`git/${endpoint}`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(payload) });
      return await response.json();
    } catch {
      return { ok: false, error: { code: "internal", message: "git route unavailable" } };
    }
  };
  return {
    config: () => post("config", {}),
    status: (path) => post("status", { path }),
    addWorktree: (path, name2, baseRef) => post("worktree-add", { path, name: name2, ...baseRef === void 0 ? {} : { baseRef } }),
    removeWorktree: (path, worktreePath, opts = {}) => post("worktree-remove", { path, worktreePath, force: opts.force === true, deleteBranch: false })
  };
}
function installSessionDispatch(target, registry, git, local, verification) {
  target = originalInstance(target);
  const descriptor = Object.getOwnPropertyDescriptor(target, "startSession");
  const installed = target.startSession;
  if (typeof installed !== "function") throw new Error("startSession \u65B0\u5EFA\u5165\u53E3\u4E0D\u53EF\u7528");
  const initial = installed[TERMINAL]?.inactive() ? installed[TERMINAL].native : installed[NATIVE] ?? installed;
  const native = isNative(initial) ? initial : Object.getPrototypeOf(target).startSession;
  if (typeof native !== "function" || !isNative(native)) throw new Error("\u539F\u751F\u65B0\u5EFA\u4F1A\u8BDD\u8FB9\u754C\u4E0D\u5339\u914D");
  if (initial !== native && !isGraph(initial)) throw new Error("startSession \u88AB\u672A\u77E5\u5305\u88C5\u63A5\u7BA1\uFF1B\u4EC5\u9A8C\u8BC1 Git Graph 0.4.6 \u7684\u5B8C\u6574\u8DEF\u7531\u6307\u7EB9");
  if (descriptor && !descriptor.configurable) throw new Error("startSession \u5C5E\u6027\u4E0D\u53EF\u914D\u7F6E");
  if (typeof registry.list?.getSnapshot !== "function" || typeof registry.create !== "function") throw new Error("Git Graph Workspace \u80FD\u529B\u4E0D\u5339\u914D");
  if (native[NATIVE] !== native) Object.defineProperty(native, NATIVE, { value: native, configurable: true });
  let active = true;
  let route = initial;
  const faces = /* @__PURE__ */ new WeakSet();
  const layers = initial === native ? [] : [{ method: initial, restore: native, enabled: true }];
  let lastFace = native;
  const routing = /* @__PURE__ */ new Set();
  const restoreProperty = () => {
    if (Object.getOwnPropertyDescriptor(target, "startSession")?.get !== getter) return;
    if (descriptor && initial === native) Object.defineProperty(target, "startSession", descriptor);
    else delete target.startSession;
  };
  const getter = () => {
    if (!active) return route;
    const predecessor = route;
    const face = function(workspaceId, options) {
      if (!active) {
        const index = layers.findIndex((item) => item.method === predecessor);
        const delegate = index < 0 ? predecessor : layers.slice(0, index + 1).findLast((item) => item.enabled)?.method ?? native;
        return delegate.call(target, workspaceId, options);
      }
      if (local(workspaceId, options)) return;
      if (route === native) return native.call(target, workspaceId, options);
      const run = () => bindGraph046(
        (id) => native.call(target, id, options),
        target,
        registry,
        git,
        routing,
        (id) => id ?? registry.list.getSnapshot().items.find((item) => item.sessionIds.includes(target.mainReference?.sessionId))?.workspaceId ?? registry.list.getSnapshot().items[0]?.workspaceId
      )(workspaceId);
      if (!verification) return run();
      return verification.version().then(() => active ? run() : native.call(target, workspaceId, options)).catch((error) => verification.conflict(String(error)));
    };
    Object.defineProperty(face, TERMINAL, { value: { native, face, inactive: () => !active } });
    faces.add(face);
    lastFace = face;
    return face;
  };
  const setter = (method) => {
    method = method?.[NATIVE] === native ? native : method?.[TERMINAL]?.face ?? originalInstance(method);
    const restoring = method?.[TERMINAL]?.native === native && method[TERMINAL].inactive() ? native : method;
    const layer = layers.find((item) => item.enabled && item.restore === method) ?? layers.find((item) => item.enabled && item.restore === restoring);
    if (layer) {
      layer.enabled = false;
      route = layers.findLast((item) => item.enabled)?.method ?? native;
      if (!active && route === native) restoreProperty();
      return;
    }
    if (faces.has(method) || restoring === native) return;
    if (typeof method !== "function" || !isGraph(method)) {
      if (!active) {
        Object.defineProperty(target, "startSession", { configurable: true, writable: true, value: method });
        return;
      }
      throw new Error("\u62D2\u7EDD\u672A\u77E5 startSession \u63A5\u7BA1\uFF1B\u4EC5\u652F\u6301\u5DF2\u9A8C\u8BC1\u7684 Git Graph 0.4.6 \u8DEF\u7531");
    }
    layers.push({ method, restore: lastFace, enabled: true });
    route = method;
  };
  Object.defineProperty(target, "startSession", { configurable: true, enumerable: descriptor?.enumerable ?? false, get: getter, set: setter });
  return {
    owns: () => Object.getOwnPropertyDescriptor(target, "startSession")?.get === getter,
    dispose() {
      if (!active) return;
      active = false;
      if (Object.getOwnPropertyDescriptor(target, "startSession")?.get !== getter) return;
      if (route === native) restoreProperty();
    }
  };
}

// src/client/runtime.tsx
var installations = /* @__PURE__ */ new WeakMap();
var activationGeneration = 0;
function activateClientRuntime(ctx) {
  const key = originalInstance(ctx.sessions);
  const existing = installations.get(key);
  if (existing) return existing;
  const generation = ++activationGeneration;
  const status = { state: "checking", reason: "\u6B63\u5728\u68C0\u67E5\u8FD0\u884C\u65F6\u517C\u5BB9\u6027", adapter: ADAPTER_ID, version: RUNTIME_PACKAGE_VERSION, build: TARGET_BUILD, missingCapabilities: [] };
  const listeners = /* @__PURE__ */ new Set();
  const subscribeStatus = (listener) => {
    listeners.add(listener);
    return () => {
      listeners.delete(listener);
    };
  };
  const disposers = [];
  const ownership = [];
  const drafts = /* @__PURE__ */ new Map();
  const localFiles = /* @__PURE__ */ new Map();
  const submissions = /* @__PURE__ */ new Map();
  const pendingReferences = /* @__PURE__ */ new Map();
  const recoveries = /* @__PURE__ */ new Map();
  const recoveryListeners = /* @__PURE__ */ new Set();
  const subscribeRecovery = (listener) => {
    recoveryListeners.add(listener);
    return () => {
      recoveryListeners.delete(listener);
    };
  };
  let active = true;
  let business = false;
  let restored = false;
  let restoreNativeSelection;
  const sessions = originalInstance(ctx.sessions);
  const manager = originalInstance(sessions.manager);
  const navigation = originalInstance(ctx.uiWorkspace);
  const conversation = originalInstance(ctx.conversation);
  const gateway = originalInstance(ctx.remote);
  const core = originalInstance(ctx.slots._core);
  const isDraft = (id) => typeof id === "string" && drafts.has(id);
  const isLocal = (id) => typeof id === "string" && /^projectless-draft-[0-9a-f-]{36}$/.test(id);
  const updateStatus = (state, reason) => {
    Object.assign(status, { state, reason, missingCapabilities: state === "ready" ? [] : [reason] });
    for (const listener of listeners) listener();
  };
  const requireActive = () => {
    if (active && business && ownership.some((check) => !check())) disable("conflict", "\u5173\u952E\u8FD0\u884C\u65F6\u65B9\u6CD5\u5DF2\u88AB\u8986\u76D6\uFF0C\u8BF7\u505C\u7528\u51B2\u7A81\u529F\u80FD\u540E\u6B63\u5E38\u91CD\u542F");
    if (!active || !business || status.state !== "ready") throw new Error(status.reason);
  };
  const wrap = (target, key2, fn) => {
    target = originalInstance(target);
    const restore = wrapRuntimeMethod(target, key2, fn);
    const installed = target[key2];
    const check = () => target[key2] === installed;
    let released = false;
    const release = () => {
      if (released) return;
      released = true;
      const index = disposers.indexOf(release);
      if (index >= 0) disposers.splice(index, 1);
      const ownerIndex = ownership.indexOf(check);
      if (ownerIndex >= 0) ownership.splice(ownerIndex, 1);
      restore();
    };
    disposers.push(release);
    ownership.push(check);
    return release;
  };
  const deny = () => ({ ok: false, error: { code: "projectless/draft-only", message: "\u6B64\u64CD\u4F5C\u9700\u8981\u771F\u5B9E\u4F1A\u8BDD\uFF0C\u8349\u7A3F\u8EAB\u4EFD\u4E0D\u4F1A\u53D1\u9001\u5230\u5BBF\u4E3B\u3002", details: {} } });
  const removeHooks = () => {
    active = false;
    business = false;
    if (isDraft(navigation.mainReference?.sessionId)) navigation.clearMain();
    for (const id of drafts.keys()) {
      manager.handleSessionRemoved(id);
      conversation.blocks.forget(id);
    }
    drafts.clear();
    for (const id of localFiles.keys()) conversation.releaseDraftAttachment(id);
    for (const release of disposers.splice(0).reverse()) release();
    localFiles.clear();
    submissions.clear();
    for (const reference of pendingReferences.values()) reference.release();
    pendingReferences.clear();
    recoveries.clear();
    for (const listener of recoveryListeners) listener();
  };
  const disable = (state, reason) => {
    removeHooks();
    const restore = restoreNativeSelection;
    restoreNativeSelection = void 0;
    if (restore) void Promise.resolve().then(restore).catch(() => {
    });
    updateStatus(state, reason);
  };
  const localIdentity = (value) => isLocal(value) || typeof value === "object" && value !== null && Object.values(value).some(localIdentity);
  try {
    if (sessions.createProjectlessDraft || /projectless\/new-session/.test(Function.prototype.toString.call(navigation.startSession))) throw new Error("\u68C0\u6D4B\u5230\u65E7\u5F52\u6863\u8865\u4E01\uFF1B\u8BF7\u5148\u660E\u786E\u6062\u590D\u539F\u7248\u540E\u518D\u542F\u7528");
    for (const method of ["shellFor", "sink"]) {
      if (typeof conversation.input?.[method] !== "function") throw new Error("\u8F93\u5165\u670D\u52A1\u7F3A\u5C11\u5FC5\u8981\u80FD\u529B");
    }
    if (typeof conversation.blocks?.forget !== "function") throw new Error("\u7F3A\u5C11\u8349\u7A3F\u72B6\u6001\u91CA\u653E\u63A5\u53E3");
    if (typeof navigation.connectWorkspace !== "function" || typeof sessions.create !== "function") throw new Error("\u4F1A\u8BDD\u63A5\u53E3\u4E0D\u5339\u914D");
    if (!core || typeof core.factory !== "function" || !conversation.input) throw new Error("\u539F\u751F\u89C6\u56FE\u6216\u8F93\u5165\u670D\u52A1\u4E0D\u5339\u914D");
    wrap(navigation, "restoreSelection", (original, receiver, args) => {
      restored = true;
      const saved = receiver.selection.getSnapshot();
      const history = args[1].byId[saved.sessionId];
      const choice = decodeSelection(localStorage.getItem(SELECTION_KEY));
      if (active && !saved.subagentAddress && (!history || history.blank) && choice.kind === "projectless") {
        if (!business) restoreNativeSelection = () => original.apply(receiver, args);
        return Promise.resolve();
      }
      if (active && business && !saved.subagentAddress && (!history || history.blank) && choice.kind === "project" && args[0].items.some((item) => item.workspaceId === choice.workspaceId)) return receiver.openWorkspace(choice.workspaceId);
      return original.apply(receiver, args);
    });
    const dispatch = installSessionDispatch(navigation, originalInstance(ctx.workspaces), gitGraphTransport(), (workspaceId, options) => {
      if (!active || !business) return false;
      requireActive();
      return ctx.bail("projectless/new-session", workspaceId, navigation.mainReference?.sessionId, options) === true;
    }, {
      async version() {
        const service = ctx.get("remote.pluginManager");
        if (!service) throw new Error("\u65E0\u6CD5\u8BFB\u53D6 Git Graph \u63D2\u4EF6\u7248\u672C\uFF0C\u62D2\u7EDD\u672A\u9A8C\u8BC1\u7EC4\u5408");
        const result = await service.listBundles({});
        if (!result.ok) throw new Error("\u65E0\u6CD5\u786E\u8BA4 Git Graph \u7248\u672C\uFF1A" + result.error.message);
        const graph = result.value.find((item) => item.name === "@linxin666/dsh-client-ui-git-graph");
        if (!graph?.enabled || graph.version !== "0.4.6") throw new Error("\u4EC5\u9A8C\u8BC1 Git Graph 0.4.6\uFF1B\u5F53\u524D\u7248\u672C\uFF1A" + (graph?.version ?? "\u672A\u77E5"));
      },
      conflict(reason) {
        disable("conflict", reason);
      }
    });
    disposers.push(dispatch.dispose);
    ownership.push(dispatch.owns);
  } catch (error) {
    for (const dispose2 of disposers.splice(0).reverse()) dispose2();
    active = false;
    updateStatus("conflict", String(error));
  }
  try {
    if (!active) throw new Error(status.reason);
    wrap(manager, "buildListSnapshot", (original, receiver, args) => {
      if (active) {
        for (const item of drafts.values()) if (!receiver.summaries.some((row) => row.sessionId === item.summary.sessionId)) receiver.summaries.push(item.summary);
      }
      return original.apply(receiver, args);
    });
    wrap(manager, "refreshProjections", (original, receiver, args) => isLocal(args[0]) ? Promise.resolve() : original.apply(receiver, args));
    wrap(manager, "handleConnected", (original, receiver, args) => {
      const result = original.apply(receiver, args);
      if (active) for (const [id, item] of drafts) receiver.projectionStore(id).seed({ asOfSeq: 0, values: item.values });
      receiver.notifier.markDirty();
      return result;
    });
    wrap(manager, "createSession", (original, receiver, args) => {
      const session = original.apply(receiver, args);
      if (!isDraft(args[0])) return session;
      const releases = [];
      const wrapSession = (key2, replacement) => releases.push(wrap(session, key2, replacement));
      wrapSession("doOpen", () => {
        if (!active) throw new Error("Local draft adapter disposed");
        session.openState = "open";
        session.notifier.markDirty();
        return Promise.resolve();
      });
      wrapSession("dispose", async (dispose2, owner, values) => {
        try {
          return await dispose2.apply(owner, values);
        } finally {
          for (const release of releases.reverse()) release();
        }
      });
      return session;
    });
    const methods = {
      createProjectlessDraft(values) {
        requireActive();
        const sessionId = "projectless-draft-" + crypto.randomUUID();
        const summary = { sessionId, updatedAt: Date.now(), running: false, blank: true, agentAvailable: true };
        drafts.set(sessionId, { summary, values });
        manager.recordMutation({ kind: "placeholder", summary });
        manager.projectionStore(sessionId).seed({ asOfSeq: 0, values });
        sessions.projectList();
        return sessionId;
      },
      isProjectlessDraft: isDraft,
      updateProjectlessDraft(id, key2, value) {
        requireActive();
        const draft = drafts.get(id);
        if (!draft) throw new Error("Not a live projectless draft");
        draft.values[key2] = value;
        const store = manager.projectionStore(id);
        store.apply(key2, value, (store.seqOf(key2) ?? 0) + 1);
      },
      discardProjectlessDraft(id) {
        if (!drafts.delete(id)) return;
        manager.handleSessionRemoved(id);
        conversation.blocks.forget(id);
        for (const [file, owner] of localFiles) if (owner === id) localFiles.delete(file);
      }
    };
    for (const [key2, method] of Object.entries(methods)) {
      if (key2 in sessions) throw new Error("Draft method already installed: " + key2);
      sessions[key2] = method;
      disposers.push(() => {
        if (sessions[key2] === method) delete sessions[key2];
      });
    }
    wrap(gateway, "invoke", async (original, receiver, args) => {
      if (!args[2].active) return original.apply(receiver, args);
      const prepared = receiver.prepareInvocation(...args);
      if (!localIdentity(prepared.args)) return original.apply(receiver, args);
      if (!active || !business || status.state !== "ready") return deny();
      prepared.signal.throwIfAborted();
      if (!args[2].active) return deny();
      const id = Object.values(prepared.args).find(isLocal) ?? Object.values(prepared.args).map((value) => value?.sessionId).find(isLocal);
      const positional = args[1]?.parameterIndex === 0 && id ? [id, ...args[4]] : args[4];
      const result = await ctx.bail("projectless/draft-rpc", prepared.endpoint, positional, prepared.signal) ?? deny();
      prepared.signal.throwIfAborted();
      if (!active || !args[2].active) return deny();
      if (!result.ok) return result;
      const descriptor = args[0];
      return { ok: true, value: descriptor.result.mode === "strict" && descriptor.result.decode ? descriptor.result.decode(result.value) : result.value };
    });
    wrap(gateway, "invokeStream", (original, receiver, args) => {
      const prepared = receiver.prepareInvocation(...args);
      if (localIdentity(prepared.args)) throw new Error("\u672C\u5730\u8349\u7A3F\u4E0D\u652F\u6301\u4F1A\u8BDD\u6D41\u5F0F\u7AEF\u70B9");
      return original.apply(receiver, args);
    });
    const localShells = /* @__PURE__ */ new WeakSet();
    wrap(conversation.input, "shellFor", (original, receiver, args) => {
      const shell = original.apply(receiver, args);
      if (isLocal(args[0].sessionId) && !localShells.has(shell)) {
        localShells.add(shell);
        const release = wrap(shell, "bindDraftPersistence", () => () => {
        });
        args[0].ctx.effect(() => release);
      }
      return shell;
    });
    wrap(conversation.input, "sink", (original, receiver, args) => {
      const [session, text, attachments, mode, signal] = args;
      if (!isLocal(session.sessionId)) return original.apply(receiver, args);
      if (text === "" && attachments.length === 0) return Promise.resolve({ kind: "success" });
      requireActive();
      return ctx.bail("projectless/first-send", session, text, attachments, mode, signal) ?? Promise.resolve({ kind: "error", text: "\u9996\u6B21\u53D1\u9001\u670D\u52A1\u5C1A\u672A\u5C31\u7EEA" });
    });
    installAttachmentRuntime(conversation, wrap, localFiles, isLocal, requireActive);
    installNativeUi(ctx, {
      core,
      generation,
      status,
      disposers,
      isDraft,
      requireActive,
      localFiles,
      recoveries,
      subscribeRecovery,
      subscribeStatus,
      installed: () => active,
      readyForBusiness: () => active && business
    });
    if (sessions.list.getSnapshot().phase === "ready" && !restored) disable("restart-required", "\u9002\u914D\u52A0\u8F7D\u665A\u4E8E\u539F\u751F\u542F\u52A8\u6062\u590D\uFF0C\u8BF7\u6B63\u5E38\u91CD\u542F\u5E94\u7528");
  } catch (error) {
    if (status.state !== "conflict") disable("failed", String(error));
  }
  const dispose = () => {
    if (!active && installations.get(key) !== runtime) return;
    removeHooks();
    if (installations.get(key) === runtime) installations.delete(key);
    listeners.clear();
    recoveryListeners.clear();
  };
  ctx.effect(() => dispose);
  const observers = /* @__PURE__ */ new Map();
  const endFirstSend = (id) => {
    submissions.delete(id);
    observers.get(id)?.();
    observers.delete(id);
    pendingReferences.get(id)?.release();
    pendingReferences.delete(id);
  };
  const observeSend = (id, session, onDispatch) => {
    const releases = [];
    observers.set(id, () => {
      for (const release of releases.reverse()) release();
    });
    const wrapSession = (key2, replacement) => releases.push(wrap(session, key2, replacement));
    wrapSession("beginSubmission", (begin, owner, values) => {
      const operation = submissions.get(owner.sessionId);
      if (!operation || operation.requestId !== void 0) return begin.apply(owner, values);
      return trackNativeSubmission(operation, (input) => begin.call(owner, input), values[0]);
    });
    wrapSession("prompt", async (prompt, owner, values) => {
      const operation = submissions.get(owner.sessionId);
      if (operation?.requestId === void 0 || operation.requestId !== values[3]) return prompt.apply(owner, values);
      onDispatch();
      operation.dispatched = true;
      const result = await prompt.apply(owner, values);
      if (result.ok) operation.accepted = true;
      else operation.errorCode = result.error.code;
      return result;
    });
    const observeMessages = (owner, messages) => {
      const operation = submissions.get(owner.sessionId);
      if (operation && !operation.observed && messages.some((message) => matchesNativeSubmission(operation.requestId, message))) {
        operation.observed = true;
        queueMicrotask(() => {
          if (active) ctx.bail("projectless/reconcile");
        });
      }
    };
    wrapSession("observeSubmissionEvent", (observe, owner, values) => {
      const event = values[0];
      if (event.type === "user/message") observeMessages(owner, [event.data]);
      if (event.type === "agent/inbox/spliced") observeMessages(owner, event.data.inserted);
      return observe.apply(owner, values);
    });
    wrapSession("observeSubmissionInsertions", (observe, owner, values) => {
      observeMessages(owner, values[1]);
      return observe.apply(owner, values);
    });
  };
  const runtime = {
    getStatus: () => ({ ...status, missingCapabilities: [...status.missingCapabilities] }),
    subscribeStatus,
    confirm(host) {
      if (!active || status.state === "restart-required") return false;
      if (!matchesHostRuntime(host)) {
        disable("unsupported", host.reason || "Host \u4E0E\u5BA2\u6237\u7AEF\u9002\u914D\u7248\u672C\u4E0D\u5339\u914D");
        return false;
      }
      restoreNativeSelection = void 0;
      business = true;
      updateStatus("ready", "\u65E0\u9879\u76EE\u8FD0\u884C\u65F6\u9002\u914D\u5DF2\u5C31\u7EEA");
      return true;
    },
    admission(sessionId) {
      return submissions.get(sessionId);
    },
    async sendFirstPrompt(sessionId, draftId, onDispatch, ...input) {
      const operation = { dispatched: false, accepted: false, observed: false };
      submissions.set(sessionId, operation);
      let outcome;
      try {
        requireActive();
        const reference = ctx.sessions.retain(sessionId, { source: "controllerOperation" });
        pendingReferences.set(sessionId, reference);
        const binding = await reference.ready;
        requireActive();
        if (input[1].some((id) => localFiles.get(id) !== draftId)) throw new Error("\u9644\u4EF6\u4E0D\u5C5E\u4E8E\u5F53\u524D\u8349\u7A3F");
        observeSend(sessionId, binding.session, onDispatch);
        outcome = await ctx.conversation.sendSession(binding.session, ...input);
      } catch {
        outcome = { kind: "error" };
      }
      const acceptance = classifyNativeAdmission(operation, outcome);
      if (acceptance !== "unknown") endFirstSend(sessionId);
      return acceptance;
    },
    endFirstSend,
    setRecovery(sessionId, action) {
      if (!active) return;
      if (action) recoveries.set(sessionId, action);
      else recoveries.delete(sessionId);
      for (const listener of recoveryListeners) listener();
    },
    fail(reason) {
      disable("failed", reason);
    },
    dispose
  };
  installations.set(key, runtime);
  return runtime;
}

// src/client/index.tsx
var import_jsx_runtime3 = require("react/jsx-runtime");
var PACKAGE_ID = "dsh-codexlike-projectless";
var PROJECTLESS = PROJECTLESS_ENTRY_ID;
var ADD_WORKSPACE = "::add-workspace";
var DSH_DIRECTORY_FLOW = "conversation.hero.workspace.directoryFlow";
var DIRECTORY_FLOW = "dsh-codexlike-projectless.directoryFlow";
function ProjectlessWorkspacePicker({
  open,
  anchorRef,
  selectedId,
  onPick,
  onClose,
  useWorkspaces,
  createWorkspace,
  transfer,
  bindClear,
  useDirectoryFlow,
  renderSlot,
  t
}) {
  const workspaceState = useWorkspaces((state) => state);
  const [busy, setBusy] = (0, import_react3.useState)(false);
  const [flowOpen, setFlowOpen] = (0, import_react3.useState)(false);
  const [modalError, setModalError] = (0, import_react3.useState)(null);
  const [query, setQuery] = (0, import_react3.useState)("");
  (0, import_react3.useEffect)(() => {
    if (!open) setQuery("");
  }, [open]);
  const projects = workspaceState.items;
  const index = (0, import_react3.useMemo)(() => open && projects.length > 1 ? new TextSearchIndex(projects, (row) => ({ fuzzy: [row.title], substring: [row.path] })) : void 0, [open, projects]);
  const label = (row) => {
    const peers = projects.filter((other) => other.workspaceId !== row.workspaceId && other.title === row.title);
    if (!peers.length) return row.title;
    const parts = row.path.split(/[\\/]/);
    let suffix = parts.pop();
    while (parts.length && peers.some((peer) => peer.path.replaceAll("\\", "/").endsWith(suffix))) suffix = parts.pop() + "/" + suffix;
    return /* @__PURE__ */ (0, import_jsx_runtime3.jsxs)("span", { title: row.path, children: [
      row.title,
      " \xB7 ",
      suffix
    ] });
  };
  const workspaceItems = (index?.search(query) ?? projects).map((workspace) => ({
    id: workspace.workspaceId,
    label: label(workspace),
    icon: /* @__PURE__ */ (0, import_jsx_runtime3.jsx)(import_dsh_client_ui_primitives3.IconFolderCloseRegular, { size: 16 }),
    disabled: busy
  }));
  const flowAvailable = useDirectoryFlow((occupied) => occupied);
  (0, import_react3.useEffect)(() => {
    if (flowOpen && !flowAvailable) setFlowOpen(false);
  }, [flowOpen, flowAvailable]);
  const footer = [
    {
      id: PROJECTLESS,
      label: t("picker.projectless"),
      icon: /* @__PURE__ */ (0, import_jsx_runtime3.jsx)(import_dsh_client_ui_primitives3.IconNewChatOutlineRegular, { size: 16 }),
      disabled: busy
    },
    ...flowAvailable ? [
      { type: "separator", id: "projectless-separator" },
      {
        id: ADD_WORKSPACE,
        label: t("picker.addWorkspace"),
        icon: /* @__PURE__ */ (0, import_jsx_runtime3.jsx)(import_dsh_client_ui_primitives3.IconPlusOutlineRegular, { size: 16 }),
        disabled: busy
      }
    ] : []
  ];
  const run = (operation) => {
    if (busy) return;
    setBusy(true);
    void operation().catch(() => {
      setModalError(t("transfer.failed"));
    }).finally(() => {
      setBusy(false);
    });
  };
  const [resolveConflict, setConflict] = (0, import_react3.useState)(null);
  const choose = (id) => transfer(id, () => new Promise((resolve) => setConflict(() => resolve)));
  (0, import_react3.useEffect)(() => bindClear(() => run(() => choose())), [bindClear, busy]);
  (0, import_react3.useEffect)(() => () => resolveConflict?.(false), [resolveConflict]);
  const settle = (replace2) => {
    resolveConflict?.(replace2);
    setConflict(null);
  };
  const handleSelect = (id) => {
    if (id === PROJECTLESS) {
      onClose();
      run(() => choose());
      return;
    }
    if (id === ADD_WORKSPACE) {
      onClose();
      setModalError(null);
      setFlowOpen(true);
      return;
    }
    onClose();
    run(() => choose(id));
  };
  const directoryFlowOwner = {
    open: flowOpen,
    busy,
    onPicked: (path) => {
      run(async () => {
        try {
          const workspace = await createWorkspace({ path });
          await choose(workspace.workspaceId);
        } finally {
          setFlowOpen(false);
        }
      });
    },
    onCancel: () => {
      setFlowOpen(false);
    },
    onError: (message) => {
      setFlowOpen(false);
      setModalError(message);
    }
  };
  return /* @__PURE__ */ (0, import_jsx_runtime3.jsxs)(import_jsx_runtime3.Fragment, { children: [
    /* @__PURE__ */ (0, import_jsx_runtime3.jsx)(
      import_dsh_client_ui_primitives3.Modal,
      {
        open: resolveConflict !== null,
        onClose: () => settle(false),
        closeLabel: t("transfer.cancel"),
        title: t("transfer.title"),
        footer: /* @__PURE__ */ (0, import_jsx_runtime3.jsxs)(import_jsx_runtime3.Fragment, { children: [
          /* @__PURE__ */ (0, import_jsx_runtime3.jsx)(import_dsh_client_ui_primitives3.Button, { variant: "outline", autoFocus: true, onClick: () => settle(false), children: t("transfer.cancel") }),
          /* @__PURE__ */ (0, import_jsx_runtime3.jsx)(import_dsh_client_ui_primitives3.Button, { variant: "primary", onClick: () => settle(true), children: t("transfer.replace") })
        ] }),
        children: t("transfer.warning")
      }
    ),
    /* @__PURE__ */ (0, import_jsx_runtime3.jsx)(
      import_dsh_client_ui_primitives3.Menu,
      {
        open,
        anchor: null,
        items: workspaceItems,
        footer,
        maxVisibleRows: 6,
        search: projects.length > 1 ? { label: t("picker.search"), value: query, onChange: setQuery, emptyMessage: t("picker.empty"), skipAutoFocusOnTouch: true } : void 0,
        selectedId: selectedId ?? PROJECTLESS,
        onSelect: handleSelect,
        onClose,
        side: "bottom",
        portal: true,
        anchorRef
      }
    ),
    renderSlot(DIRECTORY_FLOW, directoryFlowOwner),
    /* @__PURE__ */ (0, import_jsx_runtime3.jsx)(
      import_dsh_client_ui_primitives3.Modal,
      {
        open: modalError !== null,
        onClose: () => {
          setModalError(null);
        },
        closeLabel: t("modal.close"),
        title: t("modal.createFailed"),
        footer: /* @__PURE__ */ (0, import_jsx_runtime3.jsx)(import_dsh_client_ui_primitives3.Button, { variant: "primary", onClick: () => {
          setModalError(null);
        }, children: t("modal.close") }),
        children: /* @__PURE__ */ (0, import_jsx_runtime3.jsx)("div", { className: "dsh-codexlike-projectless-error", role: "alert", children: modalError })
      }
    )
  ] });
}
function installStyles() {
  const style = document.createElement("style");
  style.dataset.plugin = PACKAGE_ID;
  style.textContent = `
    .dsh-projectless-entry { position: absolute; z-index: 1; width: 16px; height: 16px; padding: 0;
      display: inline-flex; align-items: center; justify-content: center; border: 0; border-radius: 4px;
      background: var(--dsw-alias-interactive-bg-hover); color: var(--dsw-alias-label-primary);
      font: inherit; line-height: 1; cursor: pointer; opacity: 0; pointer-events: none; }
    [data-projectless-chip]:hover ~ .dsh-projectless-entry,
    [data-projectless-chip]:focus-visible ~ .dsh-projectless-entry,
    .dsh-projectless-entry:hover, .dsh-projectless-entry:focus-visible { opacity: 1; pointer-events: auto; }
    [data-projectless-chip]:is(:hover, :focus-visible) > svg,
    :has(> .dsh-projectless-entry:is(:hover, :focus-visible)) > [data-projectless-chip] > svg { visibility: hidden; }
    /* Keep Tab access at rest. The native row's hover rule takes precedence over display: contents. */
    :where([data-row-key="workspace:"]) > span:has(> .dsh-projectless-sidebar-new) { display: contents; }
    [data-row-key="workspace:"] > span:has(> .dsh-projectless-sidebar-new:focus-visible) { display: inline-flex; }
    .dsh-projectless-sidebar-new { position: absolute; flex: none; display: inline-flex;
      align-items: center; justify-content: center; opacity: 0; pointer-events: none;
      width: 24px; height: 24px; margin: -4px; padding: 0; border: 0; border-radius: var(--dsw-radius-xs);
      background: transparent; color: var(--dsw-alias-label-tertiary); cursor: pointer; }
    .dsh-projectless-sidebar-new:focus-visible { position: static; opacity: 1; pointer-events: auto; outline-offset: -2px; }
    @media (hover: hover) {
      [data-row-key="workspace:"]:hover .dsh-projectless-sidebar-new { position: static; opacity: 1; pointer-events: auto; }
      .dsh-projectless-sidebar-new:hover { color: var(--dsw-alias-label-primary); }
    }
    .dsh-projectless-settings { display: grid; gap: 8px; padding: 12px 0; }
    .dsh-projectless-settings-controls { display: flex; gap: 8px; }
    .dsh-projectless-settings input { flex: 1; min-width: 0; padding: 8px; color: inherit;
      background: transparent; border: 1px solid var(--dsw-alias-border-primary, #888); border-radius: 6px; }
    .dsh-projectless-settings small { overflow-wrap: anywhere; }
    .dsh-codexlike-projectless-error {
      margin-top: 8px;
      color: var(--dsw-alias-state-error-primary);
      font-size: 12px;
      line-height: 18px;
      overflow-wrap: anywhere;
    }
  `;
  document.head.appendChild(style);
  return () => {
    style.remove();
  };
}
function mirrorDirectoryFlow(slots) {
  const register = slots.register.bind(slots);
  let mirrored;
  let disposers = [];
  const release = () => {
    for (const dispose of disposers) dispose();
    disposers = [];
  };
  const sync = () => {
    const entries = slots.entries(DSH_DIRECTORY_FLOW);
    if (entries === mirrored) return;
    mirrored = entries;
    release();
    disposers = entries.map((entry) => register({
      name: DIRECTORY_FLOW,
      ...entry.options.priority === void 0 ? {} : { priority: entry.options.priority },
      ...entry.inject === void 0 ? {} : { inject: entry.inject },
      ...entry.locale === void 0 ? {} : { locale: entry.locale }
    }, entry.component));
  };
  const unsubscribe = slots.subscribe(DSH_DIRECTORY_FLOW, sync);
  sync();
  return () => {
    unsubscribe();
    release();
  };
}
var name = PACKAGE_ID;
var inject = ["connection", "locale", "slots", "sessions", "workspaces", "uiWorkspace", "conversation", "remote"];
function apply(ctx) {
  ctx.effect(installStyles, `${PACKAGE_ID}: styles`);
  ctx.effect(
    () => ctx.locale.register(PROJECTLESS_LOCALE_NS, projectlessLocales),
    `${PACKAGE_ID}: dictionaries`
  );
  const adapter = activateClientRuntime(ctx);
  const rpc = ctx.connection.rpc;
  ctx.effect(() => ctx.slots.register.bind(ctx.slots)({
    name: "settings.general.item",
    id: PACKAGE_ID,
    order: 0,
    locale: PROJECTLESS_LOCALE_NS,
    inject: () => ({ rpc, browse: () => ctx.uiWorkspace.pickDirectory(), adapter })
  }, RuntimeSettings), `${PACKAGE_ID}: settings and runtime status`);
  ctx.inject(["remote.models", "remote.session", "remote.agentPresets", "remote.permissionPresets", "remote.commands"], (scope) => {
    let active = true;
    scope.effect(() => () => {
      active = false;
    });
    void rpc.call(PROJECTLESS_RPC_CHANNEL, projectlessEndpoint("runtime-status"), {}).then((result) => {
      if (!active) return;
      if (!result.ok) throw new Error(result.error.message);
      if (adapter.confirm(result.value)) installBusiness(scope, adapter);
    }).catch((error) => {
      if (active) adapter.fail(String(error));
    });
  });
}
function RuntimeSettings(props) {
  const [status, setStatus] = (0, import_react3.useState)(props.adapter.getStatus);
  (0, import_react3.useEffect)(() => props.adapter.subscribeStatus(() => setStatus(props.adapter.getStatus())), [props.adapter]);
  return /* @__PURE__ */ (0, import_jsx_runtime3.jsxs)(import_jsx_runtime3.Fragment, { children: [
    /* @__PURE__ */ (0, import_jsx_runtime3.jsx)("p", { role: "status", children: status.reason }),
    /* @__PURE__ */ (0, import_jsx_runtime3.jsx)(ProjectlessSettings, { ...props, enabled: status.state === "ready" })
  ] });
}
function installBusiness(ctx, adapter) {
  const host = {
    async lookup(id) {
      const session = ctx.get("remote.session");
      const result = await session.list({});
      if (!result.ok) throw new Error("\u65E0\u6CD5\u6838\u5BF9\u5BBF\u4E3B\u4F1A\u8BDD");
      return result.value.items.find((row) => row.sessionId === id);
    },
    archiveSession: (id) => ctx.uiWorkspace.archiveSession(id)
  };
  const rpc = ctx.connection.rpc;
  let diagnosticsEnabled = false;
  let loggingFailed = false;
  const diagnostics = (event, fields = {}) => {
    if (!diagnosticsEnabled || loggingFailed) return;
    const { path: _path, ...metadata } = fields;
    console.debug(`[${PACKAGE_ID}] ${event}`, metadata);
    try {
      void rpc.call(PROJECTLESS_RPC_CHANNEL, projectlessEndpoint("log-event"), { event, fields: metadata }).then((result) => {
        if (!result.ok) throw new Error("diagnostic RPC failed");
      }).catch(() => {
        loggingFailed = true;
      });
    } catch {
      loggingFailed = true;
    }
  };
  const onError = (error) => {
    console.error(PACKAGE_ID, diagnosticErrorCode(error));
    diagnostics("client.failed", { code: diagnosticErrorCode(error) });
  };
  const directoryFlow = {
    getSnapshot: () => ctx.slots.entries(DIRECTORY_FLOW).length > 0,
    subscribe: (listener) => ctx.slots.subscribe(DIRECTORY_FLOW, listener)
  };
  ctx.effect(() => {
    let disposed = false;
    void requestProjectlessSettings(rpc).then((settings) => {
      if (disposed) return;
      diagnosticsEnabled = settings.diagnosticsEnabled;
    }).catch(onError);
    return () => {
      disposed = true;
    };
  }, `${PACKAGE_ID}: diagnostics settings`);
  const drafts = installProjectlessDrafts(ctx, host, diagnostics, onError, adapter);
  ctx.on("projectless/is-session", drafts.isProjectlessSession);
  ctx.on("projectless/label", () => ctx.locale.bind(PROJECTLESS_LOCALE_NS)("picker.projectless"));
  let clear;
  ctx.on("projectless/open-draft", async () => {
    clear?.();
  });
  ctx.on("projectless/restore-draft", () => drafts.restore().then(() => {
  }));
  const actions = () => ({
    createWorkspace: (input) => ctx.workspaces.create(input),
    transfer: drafts.transfer,
    bindClear(handler) {
      clear = handler;
      return () => {
        if (clear === handler) clear = void 0;
      };
    },
    hooks: { directoryFlow }
  });
  ctx.slots.inject("conversation.hero.workspace", () => ctx.slots.register(
    {
      name: "conversation.hero.workspace",
      priority: -1,
      children: {
        [DIRECTORY_FLOW]: { kind: "single", scope: "root" }
      },
      inject: actions,
      locale: PROJECTLESS_LOCALE_NS
    },
    ProjectlessWorkspacePicker
  ));
  ctx.slots.inject(DIRECTORY_FLOW, () => mirrorDirectoryFlow(ctx.slots));
}
return module.exports; } });
//# sourceMappingURL=client.js.map
