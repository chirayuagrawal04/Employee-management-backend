// Generate hashed password for Test@1234
const { hashPassword } = require('./src/utils/passwordHash');

const password = 'Test@1234';

hashPassword(password)
  .then(hash => {
    console.log('\n========================================');
    console.log('Password Hash Generated');
    console.log('========================================');
    console.log('\nOriginal Password:', password);
    console.log('\nHashed Password:');
    console.log(hash);
    console.log('\n========================================');
    console.log('Copy the hash above and use it in your database');
    console.log('========================================\n');
    process.exit(0);
  })
  .catch(error => {
    console.error('Error generating hash:', error);
    process.exit(1);
  });
