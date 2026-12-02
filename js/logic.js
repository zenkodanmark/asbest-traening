(function (root, factory) {
  var api = factory();
  if (typeof module === "object" && module.exports) {
    module.exports = api;
  } else {
    root.AsbestLogic = api;
  }
})(typeof globalThis !== "undefined" ? globalThis : this, function () {
  "use strict";

  var EXAM_SIZE = 20;

  function fisherYates(items, random) {
    var rand = random || Math.random;
    var arr = items.slice();
    var i;
    var j;
    var tmp;
    for (i = arr.length - 1; i > 0; i -= 1) {
      j = Math.floor(rand() * (i + 1));
      if (j < 0) {
        j = 0;
      }
      if (j > i) {
        j = i;
      }
      tmp = arr[i];
      arr[i] = arr[j];
      arr[j] = tmp;
    }
    return arr;
  }

  // Højst 20 procent fejl, rundet ned. 20 spørgsmål giver højst 4 fejl, altså 16 rigtige.
  function passMark(total) {
    if (!Number.isInteger(total) || total < 1) {
      throw new Error("passMark kræver et positivt heltal");
    }
    return total - Math.floor(total / 5);
  }

  function pickIds(poolIds, seenIds, target, random) {
    var size = Math.min(target, poolIds.length);
    var seen = new Set(seenIds);
    var unseen = poolIds.filter(function (id) {
      return !seen.has(id);
    });
    var picked;
    var reset = false;
    var already;
    var i;

    if (size === 0) {
      return { ids: [], seen: Array.from(seen), reset: false };
    }

    if (unseen.length >= size) {
      picked = fisherYates(unseen, random).slice(0, size);
      for (i = 0; i < picked.length; i += 1) {
        seen.add(picked[i]);
      }
    } else {
      reset = true;
      already = poolIds.filter(function (id) {
        return seen.has(id);
      });
      picked = fisherYates(unseen, random).concat(
        fisherYates(already, random).slice(0, size - unseen.length)
      );
      for (i = 0; i < poolIds.length; i += 1) {
        seen.delete(poolIds[i]);
      }
      for (i = 0; i < picked.length; i += 1) {
        seen.add(picked[i]);
      }
    }

    return { ids: picked, seen: Array.from(seen), reset: reset };
  }

  function shuffleOptions(question, random) {
    var order = fisherYates([0, 1, 2, 3], random);
    var options = order.map(function (index) {
      return question.options[index];
    });
    return {
      id: question.id,
      emne: question.emne,
      tekst: question["spørgsmål"],
      options: options,
      correct: order.indexOf(question.correct),
      forklaring: question.forklaring,
      kilde: question.kilde
    };
  }

  return {
    EXAM_SIZE: EXAM_SIZE,
    fisherYates: fisherYates,
    passMark: passMark,
    pickIds: pickIds,
    shuffleOptions: shuffleOptions
  };
});
