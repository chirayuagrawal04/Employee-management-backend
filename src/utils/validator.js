const validator = require("validator");

const {
  EMPLOYEE_ID_REGEX,
  PHONE_REGEX,
  GENDER_ARRAY,
  EMPLOYEE_DEPARTMENT_ARRAY,
  EMPLOYEE_STATUS_ARRAY,
  EMPLOYEE_LOCATION,
} = require("../constants/constant");

const { isEmail, isStrongPassword } = validator;

//validating Email is valid email format or not
const isValidEmail = (email) => {
  return isEmail(email);
};

//validating Password whether password is valid or not
const isValidPassword = (password) => {
  return isStrongPassword(password);
};

//validating DOB
function isValidDateOfBirth(dobString) {
  // Convert string to Date object
  const dob = new Date(dobString);

  // Check if the date is valid
  if (isNaN(dob.getTime())) {
    return "Invalid date format.";
  }

  const today = new Date();

  // Check if DOB is in the future
  if (dob > today) {
    return "Date of birth cannot be in the future.";
  }

  // Calculate age
  let age = today.getFullYear() - dob.getFullYear();
  const monthDifference = today.getMonth() - dob.getMonth();

  // Adjust age if birthday hasn't occurred yet this year
  if (
    monthDifference < 0 ||
    (monthDifference === 0 && today.getDate() < dob.getDate())
  ) {
    age--;
  }

  // Check age range (example: between 0 and 120 years)
  if (age < 0) {
    return "Date of birth indicates an invalid age.";
  }
  if (age > 120) {
    return "Age cannot be greater than 120 years.";
  }

  return "Valid date of birth.";
}

const validateRole = (req) => {
  const { name, permissions, description, isActive = true } = req.body;

  if(!name) {
    throw new Error("Invalid Role Name");
  }

  if(!permissions) {
    throw new Error("Invalid permission for role");
  }

  if(!description) {
    throw new Error("Invalid description for role");
  }

  if(description.length > 100) {
    throw new Error("Description for role is too long");
  }

  if(typeof isActive !== 'boolean') {
    throw new Error("Invalid isActive type");
  }
}

module.exports = { isValidEmail, validateRole };
