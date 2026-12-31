---
title: "GPU terms you need before reading Tiresias"
description: "A primer on the GPU execution model, memory hierarchy, compiled code and energy-measurement vocabulary that the Tiresias paper assumes you already know."
date: 2026-12-31
---

Tiresias predicts how long a GPU kernel will run and how much energy it will use, without running it. The paper leans on a lot of hardware and modelling vocabulary without stopping to define it. This post is that missing glossary: the execution model, the memory hierarchy, what compiled GPU code looks like, how GPU energy is measured, and the words the paper uses for its model.

## The execution model

- **Kernel** — one function launched to run on the GPU.
- **Grid → thread block (CTA) → thread** — a launch creates a grid of blocks, and each block has threads. The **launch configuration** is the grid dimensions plus the block size.
- **Warp / lane** — threads execute in groups of 32 called warps; a lane is one thread slot in a warp. In SIMT, all lanes of a warp run the same instruction.
- **SM (streaming multiprocessor)** — one of the GPU's independent compute units; each has four warp schedulers that issue one warp instruction per cycle. **Active SMs** are the ones with work.
- **Occupancy and residency (R)** — how many blocks (or warps) fit on one SM at a time, limited by registers, shared memory and threads per block.
- **Waves (W)** — when there are more blocks than fit on the GPU at once, the grid runs in successive waves.
- **Issue cost (κ)** — the cycles an SM needs for one warp instruction of a given type.

## The memory hierarchy

- **Registers → shared memory (per block, on-chip) → L1 → L2 → DRAM (HBM).** Every level has its own latency and bandwidth.
- **Bandwidth vs latency** — bytes per second a level can move vs the time one dependent load takes. A **pointer chase** (each load depends on the previous one) measures latency. **Little's law** turns latency and in-flight bytes into a throughput bound.
- **Sectors, coalescing, footprint vs traffic** — memory is moved in 32-byte sectors; a warp's loads that land in one sector cost one transaction. A kernel's **footprint** is the distinct bytes it touches; **traffic** is the bytes actually moved (footprint plus writes and re-reads).
- **Shared-memory banks and bank conflicts** — shared memory is divided into banks; lanes hitting the same bank word cost extra cycles. A **broadcast** (everyone reads the same address) is free. **Request width** (32, 64 or 128 bits per lane) decides how many words one instruction covers; wider requests mean fewer instructions.
- **Memory level (L2 / DRAM)** — a kernel whose data fits in L2 is faster and cheaper per access than one that streams from DRAM.

## Reading compiled code

- **PTX vs SASS** — PTX is NVIDIA's virtual assembly; SASS is the machine code actually executed. The compiler can merge scalar loads into wide vector loads, so PTX instruction counts do not describe what runs.
- **Instruction classes (pipes)** — the classes the paper counts: FP32 multiply/FMA, other floating point, integer/control, special function, shared memory, shuffle, barrier, and tensor core.
- **Barriers (`__syncthreads`) and phases** — threads of a block synchronise at block-wide barriers. Tiresias splits a block's work at those barriers into **barrier-delimited phases** and counts each phase on its own. A loop inside a phase contributes a **repetition count** (e.g. a tile-loop trip count).
- **Tensor cores** — matrix multiply-accumulate units (`HMMA` instructions) fed by matrix fragments (`LDSM`). Hopper and Blackwell add instructions like `wgmma`, TMA and async copies that Tiresias does not interpret yet.
- **Static vs data-dependent** — addresses built from constants and loop indices can be tracked statically; addresses loaded from memory cannot, and such kernels are **refused**.

## Energy, power, and measuring it

- **Power (W) × time (s) = energy (J).** Board power is read through NVIDIA's NVML sensor.
- **Why an energy label is slow** — the sensor value is smoothed and updates only every ~100 ms, so a short kernel has to be repeated until the window is long and stable: ≈40 s on H100 for 3% accuracy, and a median **151 s** per label on RTX PRO 6000 including warm-up, cooldown and validity checks.
- **Base power (P0), activity costs (r_i), power cap (Pcap)** — P0 is the power the GPU draws doing nothing; r_i is the extra energy of one byte or one instruction of class i; Pcap is the board limit.
- **Runtime dominates energy** — in the paper's 168-configuration study, log runtime explains **97.7%** of the variance in log energy (99.3% with activity counts added). Activity matters where runtime is silent: 16-byte loads instead of 4-byte loads finish DRAM-bound work in the same time with **37% less energy**.

## Modelling vocabulary

- **Static prediction** — estimate before executing the kernel: no run, no profiling, no hardware counters.
- **Microbenchmark and calibration** — tiny synthetic kernels with controlled work; fitting constants from them, once per GPU.
- **Overlap fractions** — α: how much a phase's memory and compute time overlap (0 none, 1 perfect). β: the same for fragment loads feeding tensor cores (0 perfect, 1 none).
- **Calibrated constants** — launch cost t0, block dispatch cost, L1/L2/DRAM bandwidths, load latencies λ, instruction issue costs κ, barrier latency, energy rates.
- **Fit and validation** — base power and activity rates come from a **non-negative least squares** fit over calibration windows; separate validation windows check the fit without refitting.
- **Median relative error** and **configuration selection** — the two yardsticks of the evaluation: how close the numbers are, and whether the lower-energy implementation gets picked.
- **Refused** — a kernel the analyzer cannot handle is reported as unsupported rather than guessed.

## The pipeline in one line

Synthetic calibration once per GPU → interpret the kernel's SASS and launch arguments → per-phase work → runtime → runtime × base power + activity = energy.

## You're ready if…

- you can say what a warp, an SM and a wave are;
- you know why a load from DRAM differs from one that hits L2;
- you know what a shared-memory bank conflict is;
- you know PTX is not SASS;
- you can explain why measuring energy takes minutes while predicting it takes milliseconds.
