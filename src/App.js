// var twoSum = function (nums, target) {
//   for (let i = 0; i <= target; i++) {
//     let temp = [nums.indexOf(i), nums.indexOf(target - i)]
//     console.log(nums.indexOf(i))
//     if (temp[0] > 0 && temp[1]) return temp
//   }
// }

function findPairsWithSum(nums, target) {
  const no = {}
  for (let i = 0; i < nums.length; i++) {
    const temp = target - nums[i]
    if (no[temp] !== undefined) return [nums.indexOf(nums[i]), nums.lastIndexOf(temp)]
    no[nums[i]] = true
  }
}

// Example usage:
const numbers = [-3, 4, 3, 90]
const targetSum = 0
const result = findPairsWithSum(numbers, targetSum)

console.log(result);


