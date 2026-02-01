"""
Parse scraped HTML files from japanesetest4you.com into JSON seed data.

HTML structure (consistent across grammar, vocab, reading):
- Questions: <p> tags containing numbered questions with <input type="radio"> for options
- Reading passages: <p><strong>Reading Passage N</strong></p> followed by passage text
- Answer keys: <p><strong>Answer Key:</strong></p> followed by "Question N: X (explanation)"
- Content ends at first <hr> tag
"""
import os
import re
import json
import html as html_module
from typing import Optional

HTML_DIR = os.path.join(os.path.dirname(__file__), "..", "src", "data", "html")
DATA_DIR = os.path.join(os.path.dirname(__file__), "..", "src", "data")


def strip_tags(text: str) -> str:
    """Remove HTML tags and decode entities."""
    text = re.sub(r"<[^>]+>", "", text)
    text = html_module.unescape(text)
    text = text.replace("\xa0", " ").strip()
    return text


def parse_answer_key(html_content: str) -> dict[int, int]:
    """Extract answer key: {question_number: correct_option_value}"""
    answers = {}
    # Find the Answer Key section (case-insensitive)
    ak_match = re.search(r"<p><strong>Answer [Kk]ey:?</strong></p>(.*?)(?:<hr|$)", html_content, re.DOTALL)
    if not ak_match:
        ak_match = re.search(r"Answer [Kk]ey:?</strong>(.*?)(?:<hr|$)", html_content, re.DOTALL)

    if ak_match:
        ak_text = ak_match.group(1)
        # Pattern: "Question N: X" where X is the answer number
        for m in re.finditer(r"Question\s+(\d+)\s*:\s*(\d+)", ak_text):
            q_num = int(m.group(1))
            ans_val = int(m.group(2))
            answers[q_num] = ans_val

    return answers


def parse_grammar_vocab(filepath: str, section: str) -> list[dict]:
    """Parse a grammar or vocabulary exercise page."""
    with open(filepath, "r", encoding="utf-8") as f:
        content = f.read()

    # Extract entry div content
    entry_match = re.search(r'<div class="entry clearfix">(.*?)</div>\s*<!--', content, re.DOTALL)
    if not entry_match:
        entry_match = re.search(r'<div class="entry clearfix">(.*?)(?:<div class="postmeta-secondary|<div id="comments)', content, re.DOTALL)
    if not entry_match:
        print(f"  WARNING: Could not find entry div in {filepath}")
        return []

    entry = entry_match.group(1)

    # Get answer key
    answers = parse_answer_key(entry)

    # Truncate at first <hr> or Answer Key to avoid parsing extra content
    hr_pos = entry.find("<hr")
    ak_pos = re.search(r"Answer [Kk]ey", entry)
    ak_pos = ak_pos.start() if ak_pos else -1
    cut_pos = min(p for p in [hr_pos, ak_pos, len(entry)] if p > 0)

    questions_html = entry[:cut_pos]

    # Find all question blocks: starts with a number followed by period
    # Each question is in a <p> tag with radio inputs
    question_pattern = re.compile(
        r"<p>\s*(\d+)\.\s*(.*?)</p>",
        re.DOTALL
    )

    questions = []
    for m in question_pattern.finditer(questions_html):
        q_num = int(m.group(1))
        q_block = m.group(2)

        # Split by radio inputs to get question text and options
        parts = re.split(r'<(?:br\s*/?>|input[^>]*>)', q_block)
        parts = [strip_tags(p).strip() for p in parts if strip_tags(p).strip()]

        if len(parts) < 2:
            continue

        question_text = parts[0]
        options = parts[1:]

        # Get correct answer
        correct_val = answers.get(q_num)
        if correct_val is None or correct_val > len(options):
            print(f"  WARNING: No answer for question {q_num} in {filepath}")
            continue

        correct_answer = str(correct_val)

        # Format options with labels
        labeled_options = [f"{i+1}) {opt}" for i, opt in enumerate(options)]

        # Try to extract the grammar point from the answer key explanation
        tags = []
        if section == "grammar" and correct_val <= len(options):
            tags.append(options[correct_val - 1])

        questions.append({
            "section": section,
            "subsection": "sentence_completion",
            "question_text": question_text,
            "options": labeled_options,
            "correct_answer": correct_answer,
            "explanation": None,
            "tags": tags,
            "difficulty": 3,
        })

    return questions


def parse_reading(filepath: str) -> list[dict]:
    """Parse a reading exercise page with passages and questions."""
    with open(filepath, "r", encoding="utf-8") as f:
        content = f.read()

    entry_match = re.search(r'<div class="entry clearfix">(.*?)</div>\s*<!--', content, re.DOTALL)
    if not entry_match:
        entry_match = re.search(r'<div class="entry clearfix">(.*?)(?:<div class="postmeta-secondary|<div id="comments)', content, re.DOTALL)
    if not entry_match:
        print(f"  WARNING: Could not find entry div in {filepath}")
        return []

    entry = entry_match.group(1)
    answers = parse_answer_key(entry)

    # Truncate at Answer Key
    ak_pos = entry.find("Answer Key")
    if ak_pos > 0:
        questions_html = entry[:ak_pos]
    else:
        questions_html = entry

    # Split by passage headers: "Reading Passage N" or just look for passage blocks
    # Strategy: Find all <p> blocks, categorize as passage text or questions
    paragraphs = re.findall(r"<p>(.*?)</p>", questions_html, re.DOTALL)

    current_passage = ""
    current_passage_parts: list[str] = []
    collecting_passage = False
    questions = []

    for p_html in paragraphs:
        p_text = strip_tags(p_html).strip()

        if not p_text:
            continue

        # Check if this is a passage header
        if re.match(r"Reading Passage\s*\d*", p_text, re.IGNORECASE):
            # Save previous passage if we have one
            if current_passage_parts:
                current_passage = "\n\n".join(current_passage_parts)
            current_passage_parts = []
            collecting_passage = True
            continue

        # Check if this is a question (starts with a number and has radio inputs)
        if re.match(r"\d+\.", p_text) and "<input" in p_html:
            collecting_passage = False
            if current_passage_parts:
                current_passage = "\n\n".join(current_passage_parts)
                current_passage_parts = []

            # Parse the question
            q_match = re.match(r"(\d+)\.\s*(.*)", p_text, re.DOTALL)
            if not q_match:
                continue

            q_num = int(q_match.group(1))

            # Get question text and options
            parts = re.split(r'<(?:br\s*/?>|input[^>]*>)', p_html)
            parts = [strip_tags(p).strip() for p in parts if strip_tags(p).strip()]

            if len(parts) < 2:
                # Options might be in the next <p> tags (split across paragraphs)
                question_text_raw = parts[0] if parts else p_text
                # Store partial question - we'll handle this below
                questions.append({
                    "q_num": q_num,
                    "question_text_raw": question_text_raw,
                    "options_partial": parts[1:],
                    "passage": current_passage,
                })
                continue

            question_text = parts[0]
            # Remove the question number prefix
            question_text = re.sub(r"^\d+\.\s*", "", question_text)
            options = parts[1:]

            correct_val = answers.get(q_num)
            if correct_val is None or correct_val > len(options):
                print(f"  WARNING: No answer for reading question {q_num} in {filepath}")
                continue

            labeled_options = [f"{i+1}) {opt}" for i, opt in enumerate(options)]

            questions.append({
                "section": "reading",
                "subsection": "short" if len(current_passage) < 300 else "mid" if len(current_passage) < 600 else "long",
                "passage": current_passage,
                "question_text": question_text,
                "options": labeled_options,
                "correct_answer": str(correct_val),
                "explanation": None,
                "tags": ["reading"],
                "difficulty": 4,
            })
        elif re.match(r"\d+\.", p_text) and "<input" not in p_html:
            # This might be a question whose options are in separate <p> tags
            # For reading, sometimes options overflow into next <p> elements
            # We'll handle this as a continuation
            collecting_passage = False
            if current_passage_parts:
                current_passage = "\n\n".join(current_passage_parts)
                current_passage_parts = []

            q_match = re.match(r"(\d+)\.\s*(.*)", p_text, re.DOTALL)
            if q_match:
                q_num = int(q_match.group(1))
                question_text = q_match.group(2)

                questions.append({
                    "q_num": q_num,
                    "question_text_raw": question_text,
                    "options_partial": [],
                    "passage": current_passage,
                })
        elif "<input" in p_html and not re.match(r"\d+\.", p_text):
            # Continuation options for previous question
            opts = re.split(r'<(?:br\s*/?>|input[^>]*>)', p_html)
            opts = [strip_tags(o).strip() for o in opts if strip_tags(o).strip()]
            if questions and "options_partial" in questions[-1]:
                questions[-1]["options_partial"].extend(opts)
        elif collecting_passage:
            current_passage_parts.append(p_text)

    # Post-process: finalize any partial questions
    finalized = []
    for q in questions:
        if "options_partial" in q:
            # This is a partial question that needs to be finalized
            opts = q["options_partial"]
            if len(opts) < 2:
                continue

            q_num = q["q_num"]
            question_text = re.sub(r"^\d+\.\s*", "", q["question_text_raw"])
            passage = q["passage"]

            correct_val = answers.get(q_num)
            if correct_val is None or correct_val > len(opts):
                continue

            labeled_options = [f"{i+1}) {opt}" for i, opt in enumerate(opts)]

            finalized.append({
                "section": "reading",
                "subsection": "short" if len(passage) < 300 else "mid" if len(passage) < 600 else "long",
                "passage": passage,
                "question_text": question_text,
                "options": labeled_options,
                "correct_answer": str(correct_val),
                "explanation": None,
                "tags": ["reading"],
                "difficulty": 4,
            })
        else:
            finalized.append(q)

    return finalized


def main():
    grammar_questions = []
    vocab_questions = []
    reading_questions = []

    html_files = sorted(os.listdir(HTML_DIR))

    for filename in html_files:
        if not filename.endswith(".html"):
            continue

        filepath = os.path.join(HTML_DIR, filename)

        if filename.startswith("grammar-"):
            print(f"Parsing {filename}...")
            qs = parse_grammar_vocab(filepath, "grammar")
            grammar_questions.extend(qs)
            print(f"  Extracted {len(qs)} questions")

        elif filename.startswith("vocab-"):
            print(f"Parsing {filename}...")
            qs = parse_grammar_vocab(filepath, "vocab")
            vocab_questions.extend(qs)
            print(f"  Extracted {len(qs)} questions")

        elif filename.startswith("reading-"):
            print(f"Parsing {filename}...")
            qs = parse_reading(filepath)
            reading_questions.extend(qs)
            print(f"  Extracted {len(qs)} questions")

    # Save JSON files
    with open(os.path.join(DATA_DIR, "grammar.json"), "w", encoding="utf-8") as f:
        json.dump(grammar_questions, f, ensure_ascii=False, indent=2)

    with open(os.path.join(DATA_DIR, "vocab.json"), "w", encoding="utf-8") as f:
        json.dump(vocab_questions, f, ensure_ascii=False, indent=2)

    with open(os.path.join(DATA_DIR, "reading.json"), "w", encoding="utf-8") as f:
        json.dump(reading_questions, f, ensure_ascii=False, indent=2)

    print(f"\n=== Summary ===")
    print(f"Grammar: {len(grammar_questions)} questions")
    print(f"Vocab:   {len(vocab_questions)} questions")
    print(f"Reading: {len(reading_questions)} questions")
    print(f"Total:   {len(grammar_questions) + len(vocab_questions) + len(reading_questions)} questions")
    print(f"\nSaved to {DATA_DIR}/grammar.json, vocab.json, reading.json")


if __name__ == "__main__":
    main()
