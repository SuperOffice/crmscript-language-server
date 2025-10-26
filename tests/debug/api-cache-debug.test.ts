import { computeDiagnostics } from '../../src/diagnostics/diagnostics.js';
import { ApiCacheAdapter } from '../../src/lsp/adapters/api-cache-adapter.js';
import { ApiReferenceCache } from '../../src/utils/api-cache.js';

describe('API Cache Debug', () => {
  it('should debug what is in structMembers with API cache', async () => {
    // Create API cache (this will load the YAML file)
    const utilsCache = new ApiReferenceCache();
    await utilsCache.load('assets/api-reference.yaml');
    const apiCache = new ApiCacheAdapter(utilsCache);
    
    // Get DateTime methods
    const dateTimeMethods = apiCache.getMethodsInNamespace('DateTime');
    // eslint-disable-next-line no-console
    console.log('DateTime methods from API cache:');
    dateTimeMethods.forEach(method => {
      // eslint-disable-next-line no-console
      console.log(`  - ${method.name} (${method.returnType})`);
    });
    
    // Get NSAppointmentAgent methods
    const agentMethods = apiCache.getMethodsInNamespace('NSAppointmentAgent');
    // eslint-disable-next-line no-console
    console.log('NSAppointmentAgent methods from API cache:');
    agentMethods.slice(0, 10).forEach(method => {
      // eslint-disable-next-line no-console
      console.log(`  - ${method.name} (${method.returnType})`);
    });
    
    const code = `
void test() {
  DateTime dt = DateTime.Now();
  dt = dt.addMonth(4);
  
  NSAppointmentAgent aa = NSAppointmentAgent();
  NSRecurrenceInfo ae = NSRecurrenceInfo();
  NSRecurrenceInfo ri = aa.CalculateDays(ae);
}
    `;

    // Set debug environment variables
    process.env.DEBUG_SEM = 'true';
    process.env.DEBUG_STRUCT = 'true';
    
    const diagnostics = computeDiagnostics(code, undefined, 2, apiCache);
    
    delete process.env.DEBUG_SEM;
    delete process.env.DEBUG_STRUCT;
    
    // Should not have any CRMSCRIPT_E102 errors for addMonth or CalculateDays
    const structErrors = diagnostics.filter(d => d.code === 'CRMSCRIPT_E102');
    // eslint-disable-next-line no-console
    console.log('CRMSCRIPT_E102 errors:', structErrors.map(e => ({ 
      line: e.range.start.line, 
      message: e.message 
    })));
    
    expect(structErrors).toHaveLength(0);
  });
});