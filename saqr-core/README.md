# SAQR Core — first private inference provider

This folder boots a self-hosted, OpenAI-compatible text inference API for SAQR.
It is the first infrastructure step toward SAQR Core; it is **not** a model
trained from scratch and it is not yet connected to the production chat route.

## Initial model

- Base model: `Qwen/Qwen3-4B-Instruct-2507`
- GGUF quantization: `Q4_K_M` (about 2.5 GB of weights)
- GGUF distribution: `bartowski/Qwen_Qwen3-4B-Instruct-2507-GGUF`
- License: Apache-2.0 (verify the model card and notices before redistribution)
- Runtime: `llama.cpp` server
- API: `POST /v1/chat/completions`, including streaming support

The 4B model is a practical starter for experimentation, not a claim of
ChatGPT-level performance. It is text-only in this setup; the existing Gemini
path remains responsible for image/PDF workflows until multimodal support is
implemented and tested.

## Run locally

1. Install Docker Engine and the Docker Compose plugin.
2. Copy `.env.example` to `.env`.
3. Put a long random value in `SAQR_CORE_API_KEY`.
4. Start the service:

   ```sh
   docker compose -f saqr-core/compose.yaml --env-file saqr-core/.env up -d
   ```

5. Check readiness:

   ```sh
   curl http://localhost:8080/health
   ```

6. Send a test prompt:

   ```sh
   curl http://localhost:8080/v1/chat/completions \
     -H "Authorization: Bearer $SAQR_CORE_API_KEY" \
     -H "Content-Type: application/json" \
     -d '{"model":"Qwen3-4B-Instruct-2507","messages":[{"role":"system","content":"تحدث باللهجة السعودية."},{"role":"user","content":"عرّف بنفسك باختصار."}],"temperature":0.4,"max_tokens":180}'
   ```

The first start downloads the model. Keep the model cache volume so restarts do
not download it again.

## Test on Kaggle GPU

A ready-to-run notebook is included at
[`saqr-core/kaggle/saqr_core_gpu_test.ipynb`](./kaggle/saqr_core_gpu_test.ipynb).

1. Open the notebook in GitHub and download it, or import it into Kaggle.
2. In Kaggle Notebook settings, enable **Internet** and select a **GPU** accelerator.
3. Run the cells from top to bottom. The notebook loads the same Qwen3-4B-Instruct-2507
   base model in 4-bit mode, tests Saudi-Arabic prompts, and records generation times.
4. Download `saqr_core_evaluation.json` from the notebook output and review the
   answers before making any integration decision.

This Kaggle notebook uses Transformers for evaluation; it is a test harness, not
a permanent hosted API. Kaggle sessions are temporary and resource availability
is not guaranteed. It does not need or request any SAQR, Gemini, or other API key.

## Hardware and deployment

The default Compose file uses CPU mode for broad local compatibility. CPU
inference can be slow and needs several GB of RAM beyond the model file.
For a public service, use a GPU host with a persistent model cache and switch
the image to `ghcr.io/ggml-org/llama.cpp:server-cuda`, then set
`--n-gpu-layers 99`. Do not deploy this 4B model on the existing small Render
web service: it does not have the RAM/GPU capacity for reliable inference.

Never expose port 8080 publicly without HTTPS and a strong API key. Restrict
network access to the SAQR backend where possible. Do not put the key in the
browser or Git repository.

## Integration status

This is intentionally isolated from `server.js` for the first milestone.
The next milestone is to add a server-side SAQR Core adapter, health checks,
streaming/fallback behavior, and tests. Gemini remains unchanged and active
until the self-hosted endpoint has passed acceptance tests.

## Model adaptation roadmap

1. Build a Saudi-Arabic instruction dataset with licensed or user-authorized data.
2. Remove duplicates and personal/sensitive data; create train/validation/test splits.
3. Evaluate the untouched base model on a fixed Saudi Arabic benchmark.
4. Fine-tune with LoRA/QLoRA on suitable GPU hardware.
5. Compare the tuned model against the baseline and keep it only if it improves.
6. Add safety, prompt-injection, tool-use, and regression evaluations before rollout.

Fine-tuning changes model behavior; it does not create a foundation model from
scratch. Training a competitive foundation model from scratch is a separate,
much larger research and compute project.
