Shared colors, typography, radii, shadows, and layout dimensions live in
`tokens.css`. Use semantic names such as `bg-primary`, `bg-secondary`,
`text-ink`, or `var(--color-primary)` instead of repeating literal values.

Reusable visual patterns live in `components/`:

- `avatars.css` defines sizes for avatars and avatar group overflow counts.
- `buttons.css`: button variants and sizes, used through the Button component.
- `forms.css`: field labels, controls, focus, validation, and helper messages.
- `patterns.css`: shared panels, headings, page sections, and scroll regions.

Keep one-off positioning and feature layout utilities in the page. Extract a
named class when a meaningful visual pattern repeats; do not create a class
for every combination of flex, spacing, or alignment utilities.

These classes use Tailwind's components layer so utility classes can still
override them. User-selected project colors and other dynamic values remain
data rather than theme tokens.
