
import pandas as pd
import os

FAKE_PATH = "dataset/Fake.csv"
REAL_PATH = "dataset/True.csv"

print("Checking dataset files...")

if not os.path.exists(FAKE_PATH):
    raise FileNotFoundError("Fake.csv not found!")

if not os.path.exists(REAL_PATH):
    raise FileNotFoundError("True.csv not found!")

fake_df = pd.read_csv(FAKE_PATH)
real_df = pd.read_csv(REAL_PATH)

print("\n========== DATASET INFORMATION ==========")

print("\nFake News Dataset:")
print("Rows:", len(fake_df))
print("Columns:", fake_df.columns.tolist())

print("\nReal News Dataset:")
print("Rows:", len(real_df))
print("Columns:", real_df.columns.tolist())

print("\nFake News Sample:")
print(fake_df[["title", "text"]].head(2))

print("\nReal News Sample:")
print(real_df[["title", "text"]].head(2))

print("\n========== DATASET CHECK COMPLETE ==========")
