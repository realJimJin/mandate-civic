#!/bin/sh
set -eu
dir=.models/Xenova/all-MiniLM-L6-v2
mkdir -p "$dir/onnx"
for file in tokenizer.json tokenizer_config.json config.json onnx/model_quantized.onnx; do
 curl -fsSL "https://huggingface.co/Xenova/all-MiniLM-L6-v2/resolve/main/$file" -o "$dir/$file"
done
sha256sum -c scripts/model.sha256
