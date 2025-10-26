# Contributing to CRMScript Language Server

We welcome contributions from the community! Whether it's bug reports, feature requests, documentation improvements, or code contributions, your help is appreciated.

## Getting Started

1. **Fork the Repository**

   Start by forking the repository on GitHub and cloning your fork locally:

   ```bash
   git clone <your-fork-url>
   cd crmscript-language-server
   ```

2. **Install Dependencies**

    Install the necessary dependencies using npm:

    ```bash
    npm install
    ```

3. **Build the Project**

    Build the project to ensure everything is set up correctly:

    ```bash
    npm run build
    ```

## Development Workflow

- Use `npm run build:watch` to automatically rebuild the project on code changes.
- Write tests for any new features or bug fixes you implement. Use `npm test` to run the test suite.
- Follow the existing code style and conventions. Use `npm run lint` to check for linting issues.
- Ensure type safety by running `npm run type-check`.

## Submitting Contributions

1. **Create a Branch**

   Create a new branch for your feature or bug fix:

   ```bash
   git checkout -b my-feature-branch
   ```

2. **Make Changes**

    Implement your changes, ensuring to write tests and update documentation as needed.

3. **Commit Changes**

   Commit your changes with a descriptive commit message:

   ```bash
   git commit -m "Add my new feature"
   ```

4. **Push to Your Fork**

    Push your changes to your forked repository:

    ```bash
    git push origin my-feature-branch
    ```

5. **Create a Pull Request**

    Open a pull request against the main repository's `main` branch. Provide a clear description of your changes and any relevant context.

## Code of Conduct

By participating in this project, you agree to abide by the [Code of Conduct](CODE_OF_CONDUCT.md). Please read it to understand the expectations for behavior within our community.

## Contact

If you have any questions or need assistance, feel free to open an issue on GitHub or reach out to the maintainers directly.
