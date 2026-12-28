#!/usr/bin/env python3
"""Checks that a pull request uses a conventional title and the template headings.

TITLE and BODY have its text. It is never part of a command, because anybody can
write it.
"""

import os
import re
import sys

TYPES = ["build", "chore", "ci", "docs", "feat", "fix", "perf", "refactor", "revert", "style", "test"]
PARTS = ["What", "Why", "Tested", "Risks"]


def problems(title, body):
    if not re.fullmatch(rf"({'|'.join(TYPES)})(\([a-z0-9-]+\))?!?: \S.*", title):
        yield f'the title has to be like "feat(docs): what it does", with one of: {", ".join(TYPES)}'
    # The template explains each part in a comment, which nobody sees.
    body = re.sub(r"<!--.*?-->", "", body.replace("\r\n", "\n"), flags=re.DOTALL)
    # What is in a block of code is not a heading.
    body = re.sub(r"^```.*?^```", "code", body, flags=re.DOTALL | re.MULTILINE)
    found = re.split(r"^## +(.+?) *$", body, flags=re.MULTILINE)
    names, texts = found[1::2], found[2::2]
    if [name for name in names if name in PARTS] != PARTS:
        yield f"the description needs these headings, in this order: {', '.join('## ' + part for part in PARTS)}"
    for name, text in zip(names, texts):
        if name in PARTS and not re.search(r"\w", text):
            yield f'"## {name}" is empty'


if __name__ == "__main__":
    wrong = list(problems(os.environ["TITLE"], os.environ["BODY"]))
    for problem in wrong:
        print(f"::error::{problem}")
    if wrong:
        sys.exit("After editing the title or description, this runs again by itself.")
    print("The title and the description are right")
