
from ml.predict import predict_news

print("\n========== NEWSGUARD TEST ==========\n")

headline = input("Enter news headline: ")

print("\nEnter article text.")
print("Type END on a new line when finished.\n")

article_lines = []

while True:
    line = input()

    if line.strip().upper() == "END":
        break

    article_lines.append(line)

article = " ".join(article_lines)

try:
    result = predict_news(headline, article)

    print("\n========== ANALYSIS RESULT ==========")

    print("Prediction:", result["prediction"])
    print("Model:", result["model"])
    print("Decision Score:", result["decision_score"])
    print("Note:", result["note"])

    print("\n====================================")

except ValueError as e:
    print("Error:", e)
