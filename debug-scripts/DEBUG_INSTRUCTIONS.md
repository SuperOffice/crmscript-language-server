# Debugging Red Squiggle Issue in VS Code

## Problem Summary
User reports red squiggles appearing on function calls like `dt.addMonth(4)` and `aa.CalculateDays(ae)` when comments are above them, but disappearing when empty lines are added.

## Test Results
Our comprehensive testing shows that the struct validator is working correctly:
- ✅ All test cases pass with 0 CRMSCRIPT_E102 errors
- ✅ Defensive validation logic prevents false positives
- ✅ API cache integration works properly in test environment
- ✅ Comments vs empty lines make no difference in test results

## Likely Cause: VS Code Environment Issue
Since tests work correctly but VS Code doesn't, this suggests an environment-specific problem.

## Debugging Steps for User

### Step 1: Check Language Server Output
1. Open VS Code
2. Go to **View > Output**
3. In the dropdown, select "CRMScript Language Server"
4. Look for messages about API cache loading:
   - Should see: "API reference loaded successfully"
   - If you see: "No API YAML path configured" or "API reference load failed" - that's the problem

### Step 2: Check Extension Configuration
1. Open VS Code Settings (Ctrl+,)
2. Search for "crmscript"
3. Verify that "API YAML Path" is configured correctly
4. The path should point to your `api-reference.yaml` file

### Step 3: Force Extension Reload
1. Open Command Palette (Ctrl+Shift+P)
2. Run "Developer: Reload Window"
3. Or try "CRMScript: Restart Language Server" if available

### Step 4: Verify File Location
Ensure your `api-reference.yaml` file is in the correct location and accessible.

### Step 5: Clear Extension Cache
1. Close VS Code completely
2. Delete the extension's cache folder (if exists)
3. Restart VS Code

### Step 6: Create Test File
Create a simple test file with the exact content that shows red squiggles:

```crmscript
DateTime dt = DateTime();
// This comment should not cause issues
dt = dt.addMonth(4);

NSAppointmentAgent aa = NSAppointmentAgent();
// Another comment
NSRecurrenceInfo ri = aa.CalculateDays(NSAppointmentEntity());
```

If red squiggles appear on the function calls, this confirms the API cache isn't loading properly.

## Expected Behavior
With properly functioning API cache:
- No red squiggles on `dt.addMonth(4)`
- No red squiggles on `aa.CalculateDays(ae)`
- Only legitimate errors should be shown (type mismatches, etc.)

## Technical Details
The struct validator uses defensive validation that only reports errors for types it has explicit knowledge about. Without API cache, it doesn't know about `DateTime.addMonth` or `NSAppointmentAgent.CalculateDays`, so it should NOT report them as errors.

If errors are appearing, it means either:
1. API cache failed to load
2. Different validation logic is running
3. VS Code is using cached/outdated extension code

## Next Steps
Based on the debugging output, we can determine the exact cause and provide a targeted fix.