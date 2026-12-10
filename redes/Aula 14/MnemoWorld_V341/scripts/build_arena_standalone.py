from pathlib import Path
# V3.4.1: a demo testada é a fonte de verdade.
# Evita regressões ao regenerar um HTML a partir do roteiro desatualizado da V2.2.
root = Path(__file__).resolve().parents[1]
source = root / "MnemoDuel_Arena_Demo.html"
target = root / "PREVIA_DUELO.html"
if not source.is_file():
    raise SystemExit("Arquivo MnemoDuel_Arena_Demo.html ausente")
target.write_bytes(source.read_bytes())
print(f"Prévia sincronizada: {target.name}")
