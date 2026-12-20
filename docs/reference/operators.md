# Vendiac Solid 1.0 operators

18 operators: `==`, `!=`, `<`, `<=`, `>`, `>=`, `&&`, `||`, `!`, `+`, `-`, `*`, `/`, `%`, `?:`, `??`, `in`, `[]`.

## Grouping (())

Parentheses group sub-expressions and override precedence.

- `{{ (1 + 2) * 3 }}` → `9`
- `{{ 1 + 2 * 3 }}` → `7`

## Property access (.)

Reads a property of an object. Missing properties are null.

- `{{ product.title }}` → `Linen shirt`
- `{{ product.subtitle | default('none') }}` → `none`

## Index access ([])

Reads an array item by index or an object property by a computed key.

- `{{ products[1].title }}` → `B`
- `{{ product.tags[0] }}` → `new`
- `{{ product['vendor'] }}` → `Primosy`

## Filter pipe (|)

Passes the value on the left to a filter. Arguments use parentheses or Liquid-style colon syntax. Binds tighter than unary and arithmetic operators (+, -, *, /) and looser than property access: 'a' + 'b' | upper gives 'aB', while ('a' + 'b') | upper gives 'AB'.

- `{{ product.price | money }}` → `$25.00`
- `{{ products | map: 'title' | join: ', ' }}` → `A, B`
- `{{ 'a' + 'b' | upper }}` → `aB`
- `{{ ('a' + 'b') | upper }}` → `AB`

## Logical not (!)

true when the operand is falsy.

- `{{ !customer }}` → `true`
- `{{ !(product.price > 1000) }}` → `false`

## Unary minus (- (unary))

Negates a number. A unary plus is accepted and has no effect.

- `{{ -product.price }}` → `-2500`
- `{{ -(2 + 3) }}` → `-5`

## Multiply (*)

Multiplies two numbers.

- `{{ product.price * 2 }}` → `5000`

## Divide (/)

Divides two numbers and keeps decimals. Division by zero returns 0.

- `{{ 7 / 2 }}` → `3.5`
- `{{ 7 / 0 }}` → `0`

## Remainder (%)

Remainder of a division. Modulo by zero returns 0.

- `{{ 7 % 3 }}` → `1`

## Add or concatenate (+)

Adds numbers. If either side is a string, joins both sides as text.

- `{{ 2 + 3 }}` → `5`
- `{{ 'Save ' + 38 + '%' }}` → `Save 38%`
- `{{ 1 + '2' }}` → `12`

## Subtract (-)

Subtracts two numbers.

- `{{ product.compare_at_price - product.price }}` → `1500`

## Less than (<)

Numeric comparison: both sides are converted to numbers. Two non-numeric strings compare as false.

- `{{ product.price < 3000 }}` → `true`
- `{{ 'b' < 'a' }}` → `false`
- `{{ '10' < '9' }}` → `false`

## Less than or equal (<=)

Numeric comparison.

- `{{ 2500 <= product.price }}` → `true`

## Greater than (>)

Numeric comparison. Used for sale checks such as compare-at price greater than price.

- `{{ product.compare_at_price > product.price }}` → `true`

## Greater than or equal (>=)

Numeric comparison.

- `{{ products | length >= 2 }}` → `true`

## Membership (in)

true when the left value is in the right array (strict === equality), a substring of the right string, or a key of the right object.

- `{{ 'sale' in product.tags }}` → `true`
- `{{ 'shirt' in product.title }}` → `true`
- `{{ 'price' in product }}` → `true`
- `{{ 'hat' in product.tags }}` → `false`

## Equal (==)

Strict equality; null and undefined are equal to each other. No type coercion, so 2500 == '2500' is false.

- `{{ product.price == 2500 }}` → `true`
- `{{ product.price == '2500' }}` → `false`
- `{{ customer == null }}` → `true`

## Not equal (!=)

Negation of ==.

- `{{ product.title != 'Hat' }}` → `true`

## Logical and (&&)

Returns the left value when it is falsy, otherwise the right value (short-circuit).

- `{{ product.price > 1000 && 'sale' in product.tags }}` → `true`
- `{{ customer && customer.name }}` → ``

## Logical or (||)

Returns the left value when it is truthy, otherwise the right value (short-circuit).

- `{{ product.subtitle || product.title }}` → `Linen shirt`
- `{{ false || 'fallback' }}` → `fallback`

## Null coalescing (??)

Returns the right value only when the left value is null or undefined. Unlike ||, it keeps 0, false and empty strings.

- `{{ product.subtitle ?? 'Untitled' }}` → `Untitled`
- `{{ 0 ?? 5 }}` → `0`
- `{{ 0 || 5 }}` → `5`

## Conditional (ternary) (?:)

condition ? value_if_true : value_if_false. Right-associative, so it can be chained.

- `{{ product.compare_at_price > product.price ? 'Sale' : 'Regular' }}` → `Sale`
- `{{ 1 > 2 ? 'a' : 2 > 3 ? 'b' : 'c' }}` → `c`
