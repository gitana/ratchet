/**
 * Ported from the QUnit suites tests/js/config1.js - config6.js.
 */
import { describe, it, expect, beforeEach, afterEach } from "vitest";
import { createRatchet } from "./harness.js";

describe.each([
    ["dist/js", false],
    ["dist/js (minified)", true]
])("Ratchet.Configuration - %s", (_, min) => {
    let env;
    let Ratchet;
    let config;

    beforeEach(() => {
        env = createRatchet({ bundles: ["ratchet", "ratchet-config"], min });
        Ratchet = env.Ratchet;
        config = Ratchet.Configuration;
    });

    afterEach(() => env.close());

    it("deep merges global config, applies the type evaluator and honours replace (config1)", () => {
        config.add({
            "config": {
                "title": "Hello World",
                "body": { "message": "First Message" },
                "array": [1, 2, 3]
            }
        });
        let json = config.evaluate(null);
        expect(json.title).toBe("Hello World");
        expect(json.body.message).toBe("First Message");
        expect(json.array).toHaveLength(3);

        // deep merge
        config.add({
            "config": {
                "body": { "message": "Second Message" },
                "array": [4]
            }
        });
        json = config.evaluate(null);
        expect(json.title).toBe("Hello World");
        expect(json.body.message).toBe("Second Message");
        expect(json.array).toHaveLength(4);

        // "type" evaluator
        config.add({
            "evaluator": "type",
            "condition": "folder",
            "config": {
                "title": "Wintermute",
                "array": [5, 6]
            }
        });
        json = config.evaluate({ "type": "folder" });
        expect(json.title).toBe("Wintermute");
        expect(json.body.message).toBe("Second Message");
        expect(json.array).toHaveLength(6);

        json = config.evaluate(null);
        expect(json.title).toBe("Hello World");
        expect(json.array).toHaveLength(4);

        // "replace" for type "file"
        config.add({
            "evaluator": "type",
            "condition": "file",
            "replace": true,
            "config": { "array": [9] }
        });
        json = config.evaluate({ "type": "file" });
        expect(json.title).toBe("Hello World");
        expect(json.body.message).toBe("Second Message");
        expect(json.array).toHaveLength(1);
    });

    describe("gadget evaluator and listeners (config2)", () => {
        const gadget2 = {
            "evaluator": "gadget",
            "condition": { "gadget": "gadget2", "gadgetType": "gadgetType2" }
        };
        const addGadget2 = (buttonGroups) => config.add({ ...gadget2, "config": { buttonGroups } });

        beforeEach(() => {
            config.add({
                "config": {
                    "actions": {
                        "action1": { "title": "Action #1" },
                        "action2": { "title": "Action #2" },
                        "action3": { "title": "Action #3" }
                    }
                }
            });
            config.add({
                "evaluator": "gadget",
                "condition": { "gadget": "gadget1", "gadgetType": "gadgetType1" },
                "config": {
                    "buttonGroups": {
                        "bg1": { "actions": [{ "action": "action1" }, { "action": "action2" }] },
                        "bg2": { "actions": [{ "action": "action3" }] }
                    }
                }
            });
            addGadget2({ "bg1": { "actions": [{ "action": "action1" }] } });
        });

        it("generates binding keys with sorted, flattened properties", () => {
            const key = config.generateBindingKey("a", "b", {
                "name": "caribou",
                "properties": {
                    "p1": "v1",
                    "p3": [1, 2, 3],
                    "p4": { "p5": "v5", "p6": "v6" },
                    "p2": 3
                }
            });
            expect(key).toBe("a&b&name=caribou&properties.p1=v1&properties.p2=3&properties.p3.0=1&properties.p3.1=2&properties.p3.2=3&properties.p4.p5=v5&properties.p4.p6=v6");
        });

        it("evaluates global and gadget-scoped config", () => {
            const json1 = config.evaluate({ "gadget": "gadget1", "gadgetType": "gadgetType1" });
            expect(Object.keys(json1.actions)).toEqual(["action1", "action2", "action3"]);
            expect(json1.buttonGroups.bg1.actions).toHaveLength(2);
            expect(json1.buttonGroups.bg2.actions).toBeTruthy();

            const json2 = config.evaluate({ "gadget": "gadget2", "gadgetType": "gadgetType2" });
            expect(Object.keys(json2.actions)).toEqual(["action1", "action2", "action3"]);
            expect(json2.buttonGroups.bg1.actions).toHaveLength(1);
        });

        it("notifies listeners until they are removed", () => {
            let fired = 0;
            const listener = () => fired++;

            config.addListener(gadget2, listener);
            addGadget2({ "bg1": { "actions": [{ "action": "action2" }] } });
            expect(fired).toBe(1);
            addGadget2({ "bg1": { "actions": [{ "action": "action3" }] } });
            expect(fired).toBe(2);

            config.removeListener(gadget2, listener);
            addGadget2({ "bg2": { "actions": [{ "action": "action1" }] } });
            expect(fired).toBe(2);

            config.addListener(gadget2, listener);
            config.removeAllListeners(gadget2);
            addGadget2({ "bg2": { "actions": [{ "action": "action1" }] } });
            expect(fired).toBe(2);
        });
    });

    it("supports the 'and' logic evaluator (config3)", () => {
        config.add({
            "evaluator": "and",
            "condition": [
                { "evaluator": "page", "condition": "abc" },
                { "evaluator": "locale", "condition": "en" }
            ],
            "config": { "albumTitle": "Achtung Baby" }
        });

        expect(config.evaluate({ "page": "abc", "locale": "en" }).albumTitle).toBe("Achtung Baby");
        expect(config.evaluate({ "page": "abc", "locale": "es" }).albumTitle).toBeUndefined();
        expect(config.evaluate({ "page": "def", "locale": "es" }).albumTitle).toBeUndefined();
    });

    it("supports the 'or' logic evaluator (config4)", () => {
        config.add({
            "evaluator": "or",
            "condition": [
                { "evaluator": "page", "condition": "abc" },
                { "evaluator": "locale", "condition": "en" }
            ],
            "config": { "albumTitle": "Achtung Baby" }
        });

        expect(config.evaluate({ "page": "abc" }).albumTitle).toBe("Achtung Baby");
        expect(config.evaluate({ "locale": "en" }).albumTitle).toBe("Achtung Baby");
        expect(config.evaluate({ "page": "def", "locale": "es" }).albumTitle).toBeUndefined();
    });

    it("supports the 'not' logic evaluator", () => {
        config.add({
            "evaluator": "not",
            "condition": { "evaluator": "page", "condition": "abc" },
            "config": { "albumTitle": "Zooropa" }
        });

        expect(config.evaluate({ "page": "abc" }).albumTitle).toBeUndefined();
        expect(config.evaluate({ "page": "def" }).albumTitle).toBe("Zooropa");
    });


    describe("evaluation speed-ups", () => {

        // an evaluator that counts its calls: true when the condition equals context.match
        const counting = () => {
            const calls = [];
            config.register("counted", Ratchet.AbstractConfigurationEvaluator.extend({
                evaluate: function(engine, context, condition) {
                    calls.push(condition);
                    return JSON.stringify(condition) === JSON.stringify(context && context.match);
                }
            }));
            return calls;
        };

        it("copies merged values exactly as JSON.parse(JSON.stringify()) would", () => {
            const W = env.window;
            const value = W.eval(`({
                "date": new Date(0),
                "numbers": [NaN, Infinity, -0, 1.5, new Number(2)],
                "holes": [undefined, function() {}, , 3],
                "dropped": { "u": undefined, "f": function() {}, "kept": "yes" },
                "boxed": { "s": new String("x"), "b": new Boolean(false) },
                "custom": { "toJSON": function(key) { return "key=" + key; } },
                "inArray": [{ "toJSON": function(key) { return "index=" + key; } }],
                "proto": JSON.parse('{"__proto__": {"polluted": true}}')
            })`);
            config.add({ "config": { "value": value } });

            const result = config.evaluate(null).value;
            const expected = W.JSON.parse(W.JSON.stringify(value));

            expect(W.JSON.stringify(result)).toBe(W.JSON.stringify(expected));
            expect(Object.is(result.numbers[2], 0)).toBe(true);
            expect(Object.keys(result.dropped)).toEqual(["kept"]);
            expect(Object.prototype.hasOwnProperty.call(result.proto, "__proto__")).toBe(true);
            expect(W.Object.getPrototypeOf(result.proto)).toBe(W.Object.prototype);
            expect(W.eval("({}).polluted")).toBeUndefined();
        });

        it("keeps functions merged in as values, and drops those inside a copied object, as before", () => {
            const fn = function() {};
            config.add({ "config": { "top": fn, "a": { "x": 1 }, "inside": { "fn": fn, "y": 2 } } });
            config.add({ "config": { "a": { "fn": fn } } });
            for (let i = 0; i < 3; i++) {
                const json = config.evaluate(null);
                expect(json.top).toBe(fn);
                expect(json.a.fn).toBe(fn);
                expect(json.inside).toEqual({ "y": 2 });
            }
        });

        it("evaluates each evaluator and condition once per call", () => {
            const calls = counting();
            for (let i = 0; i < 5; i++) {
                config.add({ "evaluator": "counted", "condition": "a", "config": { ["a" + i]: true } });
                config.add({ "evaluator": "counted", "condition": { "x": [1, 2] }, "config": { ["x" + i]: true } });
            }
            const json = config.evaluate({ "match": "a" });

            expect(calls).toHaveLength(2);
            expect(Object.keys(json).sort()).toEqual(["a0", "a1", "a2", "a3", "a4"]);
        });

        it("evaluates a condition that isn't plain data for every block", () => {
            const calls = counting();
            const condition = { "fn": function() {} };
            config.add({ "evaluator": "counted", "condition": condition, "config": { "one": 1 } });
            config.add({ "evaluator": "counted", "condition": condition, "config": { "two": 2 } });
            config.evaluate({});
            expect(calls).toHaveLength(2);
        });

        it("hands back a fresh result every time, whatever the caller did to the last one", () => {
            config.add({ "config": { "list": [{ "key": "a" }], "obj": { "x": 1 } } });

            const first = config.evaluate(null);
            first.list.push({ "key": "junk" });
            delete first.obj;

            for (let i = 0; i < 3; i++) {
                const json = config.evaluate(null);
                expect(json.list).toEqual([{ "key": "a" }]);
                expect(json.obj).toEqual({ "x": 1 });
                json.list.length = 0;
            }
        });

        it("picks up blocks added and released after a result was cached", () => {
            counting();
            config.add({ "config": { "base": true } });
            config.evaluate(null);
            config.evaluate(null);

            const key = config.add({ "evaluator": "counted", "condition": "a", "config": { "extra": true } });
            expect(config.evaluate({ "match": "a" }).extra).toBe(true);
            expect(config.evaluate({ "match": "a" }).extra).toBe(true);
            expect(config.evaluate({ "match": "b" }).extra).toBeUndefined();

            config.release(key);
            expect(config.evaluate({ "match": "a" }).extra).toBeUndefined();
            expect(config.evaluate({ "match": "a" }).base).toBe(true);
        });

        it("needs resetCache() after a block is changed in place, or cacheEnabled = false", () => {
            const block = { "config": { "title": "one" } };
            config.add(block);
            config.evaluate(null);
            config.evaluate(null);

            block.config.title = "two";
            expect(config.evaluate(null).title).toBe("one");

            config.resetCache();
            expect(config.evaluate(null).title).toBe("two");

            config.cacheEnabled = false;
            block.config.title = "three";
            config.evaluate(null);
            expect(config.evaluate(null).title).toBe("three");
        });

        it("caches separately with and without noRemove", () => {
            config.add({ "config": { "list": [{ "key": "a" }, { "key": "b" }] } });
            config.add({ "config": { "list": [{ "key": "a", "remove": true }] } });
            for (let i = 0; i < 2; i++) {
                expect(config.evaluate(null, false).list.map((x) => x.key)).toEqual(["b"]);
                expect(config.evaluate(null, true).list.map((x) => x.key)).toEqual(["a", "b"]);
            }
        });

        it("gives clones and accumulated configurations the same results", () => {
            config.add({ "config": { "a": { "b": [1, 2, { "key": "k" }] } } });
            config.add({ "evaluator": "type", "condition": "folder", "config": { "a": { "c": true } } });
            const original = config.evaluate({ "type": "folder" });

            expect(config.clone().evaluate({ "type": "folder" })).toEqual(original);

            const other = config.clone(true);
            other.accumulate(config);
            expect(other.evaluate({ "type": "folder" })).toEqual(original);
        });
    });

    it.each([
        ["page", (i) => ({ "evaluator": "page", "condition": "abc" + i })],
        ["and", (i) => ({
            "evaluator": "and",
            "condition": [
                { "evaluator": "page", "condition": "abc" + i },
                { "evaluator": "locale", "condition": "en" }
            ]
        })]
    ])("evaluates quickly against a large '%s' sample set (config5 / config6)", (_, block) => {
        for (let i = 0; i < 1000; i++) {
            config.add({ ...block(i), "config": { "albumTitle": "Hail to the Thief", "band": "radiohead", "reviewers": ["joe"] } });
        }

        const start = performance.now();
        const json = config.evaluate({ "page": "abc10", "locale": "en" });
        const elapsed = performance.now() - start;

        expect(json.band).toBe("radiohead");
        expect(elapsed).toBeLessThan(1000);
    });
});
