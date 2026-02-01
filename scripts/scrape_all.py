"""
Scrape all JLPT N1 exercise pages from japanesetest4you.com using nodriver.
Saves raw HTML files to src/data/html/ for parsing.
"""
import asyncio
import os
import nodriver as uc

HTML_DIR = os.path.join(os.path.dirname(__file__), "..", "src", "data", "html")
os.makedirs(HTML_DIR, exist_ok=True)

def build_urls():
    """Build all exercise URLs."""
    urls = []

    # Grammar exercises 1-25 (long URL format)
    for i in range(1, 26):
        urls.append((
            f"grammar-{i:02d}",
            f"https://japanesetest4you.com/japanese-language-proficiency-test-jlpt-n1-grammar-exercise-{i}/"
        ))
    # Grammar exercise 26 (short URL format)
    urls.append((
        "grammar-26",
        "https://japanesetest4you.com/jlpt-n1-grammar-exercise-26/"
    ))

    # Vocab exercises 1-22 (long URL format)
    for i in range(1, 23):
        urls.append((
            f"vocab-{i:02d}",
            f"https://japanesetest4you.com/japanese-language-proficiency-test-jlpt-n1-vocabulary-exercise-{i}/"
        ))

    # Reading exercises 1-8 (long URL format)
    for i in range(1, 9):
        urls.append((
            f"reading-{i:02d}",
            f"https://japanesetest4you.com/japanese-language-proficiency-test-jlpt-n1-reading-exercise-{i:02d}/"
        ))
    # Reading exercises 9-20 (short URL format)
    for i in range(9, 21):
        urls.append((
            f"reading-{i:02d}",
            f"https://japanesetest4you.com/jlpt-n1-reading-exercise-{i:02d}/"
        ))

    return urls

async def main():
    urls = build_urls()
    print(f"Total pages to scrape: {len(urls)}")

    # Check which ones we already have
    to_fetch = []
    for name, url in urls:
        filepath = os.path.join(HTML_DIR, f"{name}.html")
        if os.path.exists(filepath) and os.path.getsize(filepath) > 1000:
            print(f"  Skipping {name} (already exists)")
        else:
            to_fetch.append((name, url))

    if not to_fetch:
        print("All pages already downloaded!")
        return

    print(f"Pages to fetch: {len(to_fetch)}")

    browser = await uc.start(headless=False)

    for i, (name, url) in enumerate(to_fetch):
        print(f"[{i+1}/{len(to_fetch)}] Fetching {name}...")
        try:
            page = await browser.get(url)
            await asyncio.sleep(5)

            html = await page.get_content()

            if len(html) < 1000:
                print(f"  WARNING: Page too small ({len(html)} chars), might be blocked/404")
                continue

            filepath = os.path.join(HTML_DIR, f"{name}.html")
            with open(filepath, "w", encoding="utf-8") as f:
                f.write(html)
            print(f"  Saved {len(html)} chars")

        except Exception as e:
            print(f"  ERROR: {e}")

        # Small delay between pages to be polite
        if i < len(to_fetch) - 1:
            await asyncio.sleep(2)

    browser.stop()
    print("\nDone!")

    # Summary
    saved = [f for f in os.listdir(HTML_DIR) if f.endswith(".html")]
    print(f"Total HTML files saved: {len(saved)}")

if __name__ == "__main__":
    asyncio.run(main())
