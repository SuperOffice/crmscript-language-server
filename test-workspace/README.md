# CRMScript Language Server Test Workspace

This directory contains sample CRMScript files for testing the language server features.

## Test Files

### example.crmscript

Comprehensive example showcasing:

- Variable declarations (Integer, String, Bool, Float)
- Function definitions
- Struct declarations and usage
- Control flow (if, for, foreach)
- Built-in types (DateTime, Vector, Map)
- Member access

Use this file to verify that all basic language features work correctly.

### errors.crmscript

Contains intentional errors to test diagnostics:

- Missing semicolons
- Type mismatches
- Undefined variables
- Undefined functions
- Invalid member access
- Missing closing braces

Open this file to verify that the language server detects and reports errors correctly.

### completions.crmscript

Test IntelliSense (auto-completion):

- Variable name completion
- Function name completion
- Function parameter completion
- Struct member completion
- Built-in type method completion

Use Ctrl+Space to trigger IntelliSense at the marked positions.

### navigation.crmscript

Test go-to-definition (F12):

- Function definitions
- Struct definitions
- Variable references
- Member access

Use F12 on identifiers to navigate to their definitions.

## Testing Checklist

1. **Syntax Highlighting**: Open any file - keywords, strings, numbers should be colored
2. **Diagnostics**: Open `errors.crmscript` - should show red squiggles under errors
3. **IntelliSense**: Open `completions.crmscript` - trigger Ctrl+Space to see suggestions
4. **Go to Definition**: Open `navigation.crmscript` - use F12 to jump to definitions
5. **Hover**: Hover over any identifier - should show type information
6. **Semantic Tokens**: Variables, parameters, functions should have distinct colors

## Known Limitations

- Struct type references in variable declarations don't get semantic highlighting (architectural limitation)
- Performance tests may show variance on slower machines (environmental, not functional)

## Feedback

If you encounter issues, check the Output panel → CRMScript Language Server for diagnostics.
