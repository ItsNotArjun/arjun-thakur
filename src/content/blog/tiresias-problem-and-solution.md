---
title: "Tiresias: the problem, and the idea that solves it"
description: "Why GPU kernel energy is expensive to measure, and how Tiresias predicts runtime and energy from compiled code and a one-time microbenchmark calibration."
date: 2026-12-31
---

Tiresias is a static predictor of GPU kernel runtime and energy. This post is about what it is trying to fix, and the shape of the fix. (If words like warp, bank conflict or SASS are new to you, the primer comes first.)

## The problem

Choosing between two implementations of the same operation — a different tile size, block size or memory access pattern — is also choosing an energy bill. The obvious way to compare them is to measure, and that is where it falls apart:

- **A valid energy label is slow.** NVML's power reading is smoothed and refreshes only every ~100 ms, so a short kernel must be repeated over a long, stable window — ≈40 s on H100 for 3% accuracy — plus warm-up, cooldown and validity checks. On RTX PRO 6000 the median label costs **151 s of exclusive GPU time**.
- **You cannot afford to measure every variant you consider**, and the measurement is the very cost you would like to avoid.

So the paper asks: **can runtime and energy be estimated accurately enough to guide software choices without ever running the target kernel?**

An estimator like that has to do three things, all surfaced by the paper's motivation study:

1. predict runtime from the **compiled code**, not the source and not PTX;
2. price **activity** on top of runtime — instruction counts and memory traffic that runtime alone cannot see;
3. get its constants from **calibration measured on the GPU itself**.

Existing tools cover only parts of this: analytical models explain execution but do not predict well across implementations; learned predictors (NeuSight, KernelSight-LM) are tied to operator families or need sweeps on the target GPU; power models such as AccelWattch need traces, profiling or counters from a real run; static PTX methods price the *declared* request widths instead of the compiled ones (65% median runtime error against 9.4% with executed widths).

## The idea

**Runtime differences between implementations are visible in SASS** — shared-memory request widths, bank conflicts, and how many blocks are resident (how much the phases overlap). Reconstruct that work from the compiled kernel, price it with constants measured once on the GPU, and runtime follows. **Energy then follows from runtime plus calibrated activity**, because runtime carries most of the energy and activity costs refine it.

## How Tiresias works

### 1. Once per GPU: synthetic calibration

Microbenchmarks with controlled work produce a calibration file:

- **Timing** — launch cost t0, block dispatch cost, L1/L2/DRAM bandwidths, load latencies λ (pointer chase), issue costs κ per instruction class, barrier latency.
- **Overlap** — α: memory/compute overlap at R resident blocks; β: overlap of fragment loads feeding tensor cores.
- **Energy** — base power P0 and activity rates r_i (per byte, per instruction class), fitted by non-negative least squares on long energy windows and checked on held-out validation windows.

### 2. Per kernel: static analysis, on the CPU, kernel never runs

Inputs: the kernel's **SASS**, its **launch arguments**, and the **memory level** (L2 or DRAM; a footprint-vs-L2 consistency check agrees with the benchmarks 166 of 167 times).

- Interpret **sampled blocks** (first and last of the grid plus interior representatives) for all their threads, with concrete addresses.
- Cut each block at **barriers** into phases; per phase count instructions per pipe, 32-byte sectors, the longest dependent load chain, and loop repetition counts.
- Estimate the grid-wide **footprint** from sampled read sectors and check cache residency.
- Account for shared-memory **bank conflicts** from the request widths.
- Derive occupancy (R), waves (W) and active SMs (A).
- **Refuse** kernels with data-dependent addresses or control flow, or anything outside its assumptions.

### 3. Runtime model

Each phase is limited by whichever resource it runs out of first:

- `S_p` — memory: bytes served by each level divided by its calibrated bandwidth;
- `L_p` — dependence chains: the longest load chain times λ, the arithmetic chain, across waves;
- `I_p` — issue: the schedulers and the busiest pipe, spread over the active SMs (with a correction φ for uneven block counts per SM).

Phase time = max of the three. Tensor-core phases charge the shared-memory/tensor pair through β. Phases combine between two extremes — fully serial and perfectly overlapped — blended by α, plus launch cost t0.

### 4. Energy model

`Ê = min(Pcap · t̂, P0 · t̂ + Σ r_i · n_i)`

Base power times predicted runtime, plus calibrated per-byte costs (DRAM, L2, stores) and per-instruction costs for eight instruction classes, capped by the board power limit. No run of the kernel, no counters, no profiling.

## Does it work?

- **Evaluated on** four NVIDIA GPUs — RTX PRO 6000 (Blackwell), RTX 5000 (Ada), A100 (Ampere), H100 (Hopper) — over microbenchmark kernels, ML operators, and **24 new matrix-multiply and attention implementations predicted before measurement**.
- **Accuracy (independent test, RTX PRO 6000)** — median **6.2% runtime error** and **12.2% energy error**; energy error 5.5–15.4% across the four GPUs.
- **Against baselines** — 6.6% vs NeuSight's 138.7%; 5.1% vs KernelSight-LM's 10.5% (and 35% zero-shot) on matched subsets.
- **Decisions** — picked the lower-energy implementation in **12 out of 12** independent-test groups on every GPU; 18.9% aggregate energy saving on RTX PRO 6000.
- **Portability** — the same model transfers to the other three architectures after synthetic recalibration only.
- **Cost** — calibration is amortised across estimates; prediction runs on the CPU and leaves the GPU free.

## Limits

- Clock changes near the power cap are not modelled and add error.
- Kernels with data-dependent addresses or reuse beyond L2 per wave are refused (13 refusals on RTX 5000).
- Memory level is supplied as an input; size and tier effects outside the model are untested.
- The independent tests cover only matmul and attention variants; production libraries and newer tensor instructions (async copies, Hopper `wgmma`, TMA) are future work.

## Takeaway

Calibrate the GPU once, interpret the code, skip the measurement. That makes energy-aware implementation screening, measurement planning and energy budgeting possible before a kernel has ever run.
